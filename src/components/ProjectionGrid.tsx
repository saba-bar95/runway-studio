"use client";

import { useMemo, useRef, useState } from "react";
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
} from "@tanstack/react-table";
import { useVirtualizer } from "@tanstack/react-virtual";
import { Download, RotateCcw } from "lucide-react";
import {
  convertFromUsd,
  convertToUsd,
  exportProjectionToCsv,
  formatCurrency,
} from "@/lib/finance";
import type {
  CurrencyCode,
  MonthOverride,
  MonthProjection,
  Scenario,
} from "@/types/scenario";

type EditableField = "revenue" | "payroll" | "fixedOpex";
type RowFilter = "all" | "burning" | "profitable" | "overridden" | "events";

interface ProjectionGridProps {
  scenario: Scenario;
  rows: MonthProjection[];
  currency: CurrencyCode;
  readOnly?: boolean;
  onOverrideCell?: (
    monthIndex: number,
    field: EditableField,
    valueUsd: number | undefined
  ) => void;
  onClearAllOverrides?: () => void;
}

interface EditableCellProps {
  monthIndex: number;
  field: EditableField;
  valueUsd: number;
  isOverridden: boolean;
  currency: CurrencyCode;
  readOnly: boolean;
  onCommit?: (
    monthIndex: number,
    field: EditableField,
    valueUsd: number | undefined
  ) => void;
}

function EditableAmountCell({
  monthIndex,
  field,
  valueUsd,
  isOverridden,
  currency,
  readOnly,
  onCommit,
}: EditableCellProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");

  const startEdit = () => {
    if (readOnly) return;
    setDraft(String(Math.round(convertFromUsd(valueUsd, currency))));
    setEditing(true);
  };

  const commit = () => {
    setEditing(false);
    const cleaned = draft.replace(/[^0-9.-]/g, "");
    if (cleaned === "") {
      if (isOverridden) {
        onCommit?.(monthIndex, field, undefined);
      }
      return;
    }
    const parsed = Number(cleaned);
    if (!Number.isFinite(parsed) || parsed < 0) return;
    const usdVal = Math.round(convertToUsd(parsed, currency) * 100) / 100;
    if (Math.abs(usdVal - valueUsd) < 0.5 && !isOverridden) return;
    onCommit?.(monthIndex, field, usdVal);
  };

  if (editing) {
    return (
      <input
        autoFocus
        data-testid={`cell-input-${monthIndex}-${field}`}
        type="text"
        inputMode="numeric"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commit();
          } else if (e.key === "Escape") {
            e.preventDefault();
            setEditing(false);
          }
        }}
        className="w-full rounded border border-[var(--copper)] bg-white px-1.5 py-0.5 text-right font-mono text-xs text-[var(--ink)] outline-none tabular"
      />
    );
  }

  return (
    <div className="group/cell relative flex items-center justify-end gap-1">
      <button
        type="button"
        disabled={readOnly}
        data-testid={`cell-${monthIndex}-${field}`}
        onClick={startEdit}
        title={
          readOnly
            ? undefined
            : isOverridden
              ? "Manual override active — click to edit"
              : "Click to override this month"
        }
        className={`relative w-full rounded px-1.5 py-0.5 text-right font-mono text-xs tabular transition ${
          readOnly
            ? "cursor-default"
            : "cursor-pointer hover:bg-[#161410]/[0.06] focus:outline-none focus:ring-1 focus:ring-[var(--copper)]"
        } ${
          isOverridden
            ? "bg-[#a93718]/[0.09] font-semibold text-[#8c2a10]"
            : "text-[var(--ink)]"
        }`}
      >
        {isOverridden && (
          <span
            aria-label="Overridden"
            className="absolute top-0.5 left-0.5 h-1.5 w-1.5 rounded-full bg-[var(--copper)]"
          />
        )}
        {formatCurrency(valueUsd, currency)}
      </button>
      {isOverridden && !readOnly && (
        <button
          type="button"
          onClick={() => onCommit?.(monthIndex, field, undefined)}
          title="Reset override"
          aria-label={`Reset ${field} override for month ${monthIndex}`}
          className="rounded p-0.5 text-[var(--copper)] opacity-70 hover:bg-[#a93718]/10 hover:opacity-100"
        >
          <RotateCcw className="h-3 w-3" />
        </button>
      )}
    </div>
  );
}

export function ProjectionGrid({
  scenario,
  rows,
  currency,
  readOnly = false,
  onOverrideCell,
  onClearAllOverrides,
}: ProjectionGridProps) {
  const [filter, setFilter] = useState<RowFilter>("all");
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const overrideTotal = useMemo(() => {
    return Object.values(scenario.overrides).reduce((acc, ov: MonthOverride) => {
      let c = 0;
      if (ov.revenue !== undefined) c++;
      if (ov.payroll !== undefined) c++;
      if (ov.fixedOpex !== undefined) c++;
      return acc + c;
    }, 0);
  }, [scenario.overrides]);

  const filteredRows = useMemo(() => {
    switch (filter) {
      case "burning":
        return rows.filter((r) => r.netCashFlow < 0);
      case "profitable":
        return rows.filter((r) => r.netCashFlow >= 0);
      case "overridden":
        return rows.filter(
          (r) =>
            r.isOverridden.revenue ||
            r.isOverridden.payroll ||
            r.isOverridden.fixedOpex
        );
      case "events":
        return rows.filter((r) => r.eventLabels.length > 0);
      default:
        return rows;
    }
  }, [rows, filter]);

  const columns = useMemo<ColumnDef<MonthProjection>[]>(
    () => [
      {
        accessorKey: "label",
        header: "Month",
        size: 98,
        cell: ({ row }) => (
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-[11px] text-[var(--muted)] tabular">
              M{String(row.original.monthIndex).padStart(2, "0")}
            </span>
            <span className="font-mono text-xs font-medium text-[var(--ink)]">
              {row.original.label}
            </span>
          </div>
        ),
      },
      {
        accessorKey: "revenue",
        header: () => (
          <span className="inline-flex items-center gap-1">
            Revenue {!readOnly && <span className="text-[var(--copper)]">✎</span>}
          </span>
        ),
        size: 132,
        cell: ({ row }) => (
          <EditableAmountCell
            monthIndex={row.original.monthIndex}
            field="revenue"
            valueUsd={row.original.revenue}
            isOverridden={row.original.isOverridden.revenue}
            currency={currency}
            readOnly={readOnly}
            onCommit={onOverrideCell}
          />
        ),
      },
      {
        accessorKey: "grossProfit",
        header: "Gross Profit",
        size: 118,
        cell: ({ row }) => (
          <span className="block text-right font-mono text-xs text-[var(--muted)] tabular">
            {formatCurrency(row.original.grossProfit, currency)}
          </span>
        ),
      },
      {
        accessorKey: "payroll",
        header: () => (
          <span className="inline-flex items-center gap-1">
            Payroll {!readOnly && <span className="text-[var(--copper)]">✎</span>}
          </span>
        ),
        size: 132,
        cell: ({ row }) => (
          <EditableAmountCell
            monthIndex={row.original.monthIndex}
            field="payroll"
            valueUsd={row.original.payroll}
            isOverridden={row.original.isOverridden.payroll}
            currency={currency}
            readOnly={readOnly}
            onCommit={onOverrideCell}
          />
        ),
      },
      {
        accessorKey: "fixedOpex",
        header: () => (
          <span className="inline-flex items-center gap-1">
            Fixed OpEx {!readOnly && <span className="text-[var(--copper)]">✎</span>}
          </span>
        ),
        size: 132,
        cell: ({ row }) => (
          <EditableAmountCell
            monthIndex={row.original.monthIndex}
            field="fixedOpex"
            valueUsd={row.original.fixedOpex}
            isOverridden={row.original.isOverridden.fixedOpex}
            currency={currency}
            readOnly={readOnly}
            onCommit={onOverrideCell}
          />
        ),
      },
      {
        accessorKey: "marketingOpex",
        header: "Marketing",
        size: 108,
        cell: ({ row }) => (
          <span className="block text-right font-mono text-xs text-[var(--muted)] tabular">
            {formatCurrency(row.original.marketingOpex, currency)}
          </span>
        ),
      },
      {
        accessorKey: "netCashFlow",
        header: "Net Cash Flow",
        size: 126,
        cell: ({ row }) => {
          const val = row.original.netCashFlow;
          return (
            <span
              className={`block text-right font-mono text-xs font-semibold tabular ${
                val >= 0 ? "text-[var(--verdigris)]" : "text-[var(--copper)]"
              }`}
            >
              {val >= 0 ? "+" : ""}
              {formatCurrency(val, currency)}
            </span>
          );
        },
      },
      {
        accessorKey: "endingCash",
        header: "Ending Cash",
        size: 132,
        cell: ({ row }) => {
          const val = row.original.endingCash;
          return (
            <span
              className={`block text-right font-mono text-xs font-semibold tabular ${
                val <= 0 ? "text-[var(--copper)]" : "text-[var(--ink)]"
              }`}
            >
              {formatCurrency(val, currency)}
            </span>
          );
        },
      },
      {
        accessorKey: "eventLabels",
        header: "Planned Events",
        size: 180,
        cell: ({ row }) =>
          row.original.eventLabels.length > 0 ? (
            <div className="flex flex-wrap gap-1">
              {row.original.eventLabels.map((lbl, idx) => (
                <span
                  key={`${row.original.monthIndex}-${idx}`}
                  className="inline-block max-w-[165px] truncate rounded bg-[var(--paper)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--ink)] border border-[var(--border)]"
                  title={lbl}
                >
                  {lbl}
                </span>
              ))}
            </div>
          ) : (
            <span className="font-mono text-[11px] text-[var(--muted)]/50">
              —
            </span>
          ),
      },
    ],
    [currency, readOnly, onOverrideCell]
  );

  const table = useReactTable({
    data: filteredRows,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  const { rows: tableRows } = table.getRowModel();

  const rowVirtualizer = useVirtualizer({
    count: tableRows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 40,
    overscan: 8,
  });

  const virtualItems = rowVirtualizer.getVirtualItems();
  const paddingTop = virtualItems.length > 0 ? virtualItems[0].start : 0;
  const paddingBottom =
    virtualItems.length > 0
      ? rowVirtualizer.getTotalSize() -
        virtualItems[virtualItems.length - 1].end
      : 0;

  const handleExportCsv = () => {
    const csv = exportProjectionToCsv(scenario, rows, currency);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${scenario.id}-${rows.length}m-${currency.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="rounded-lg border border-[var(--border)] bg-[var(--card)] shadow-[0_1px_2px_rgba(22,20,16,0.04)]">
      {/* Grid Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] px-4 py-3">
        <div>
          <h3 className="font-display text-sm font-bold tracking-tight text-[var(--ink)]">
            Monthly Cash-Flow Ledger
          </h3>
          <p className="text-xs text-[var(--muted)]">
            Virtualized TanStack Table · {filteredRows.length} of {rows.length}{" "}
            months
            {!readOnly && " · Click Revenue, Payroll, or Fixed OpEx cells to override"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-md border border-[var(--border)] bg-[var(--surface)] p-0.5 font-mono text-[11px]">
            {(
              [
                ["all", "All"],
                ["burning", "Burning"],
                ["profitable", "Profitable"],
                ["overridden", `Overrides (${overrideTotal})`],
                ["events", "Events"],
              ] as [RowFilter, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`rounded px-2 py-1 transition ${
                  filter === key
                    ? "bg-[var(--ink)] text-[var(--surface)]"
                    : "text-[var(--muted)] hover:text-[var(--ink)]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {!readOnly && overrideTotal > 0 && (
            <button
              type="button"
              onClick={onClearAllOverrides}
              className="inline-flex items-center gap-1 rounded-md border border-[var(--copper)]/35 bg-[var(--copper-soft)] px-2.5 py-1.5 font-mono text-[11px] font-medium text-[var(--copper)] hover:bg-[var(--copper)]/15"
            >
              <RotateCcw className="h-3 w-3" />
              Reset overrides
            </button>
          )}

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 font-mono text-[11px] font-medium text-[var(--ink)] hover:border-[var(--border-strong)] hover:bg-[var(--paper)]"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Virtualized Scroll Area */}
      <div
        ref={scrollRef}
        data-testid="projection-grid-scroll"
        className="max-h-[460px] overflow-auto"
      >
        <table className="w-full min-w-[1060px] border-collapse text-left">
          <thead className="sticky top-0 z-10 border-b border-[var(--border)] bg-[var(--surface)]">
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((header, idx) => (
                  <th
                    key={header.id}
                    style={{ width: header.getSize() }}
                    className={`px-3 py-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--muted)] ${
                      idx >= 1 && idx <= 7 ? "text-right" : "text-left"
                    }`}
                  >
                    {header.isPlaceholder
                      ? null
                      : flexRender(
                          header.column.columnDef.header,
                          header.getContext()
                        )}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {paddingTop > 0 && (
              <tr>
                <td style={{ height: `${paddingTop}px` }} colSpan={columns.length} />
              </tr>
            )}
            {virtualItems.map((virtualRow) => {
              const row = tableRows[virtualRow.index];
              const negCash = row.original.endingCash <= 0;
              return (
                <tr
                  key={row.id}
                  className={`h-[40px] transition-colors hover:bg-[var(--surface)] ${
                    negCash ? "bg-[#a93718]/[0.04]" : ""
                  }`}
                >
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="px-3 py-1.5 align-middle">
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext()
                      )}
                    </td>
                  ))}
                </tr>
              );
            })}
            {paddingBottom > 0 && (
              <tr>
                <td
                  style={{ height: `${paddingBottom}px` }}
                  colSpan={columns.length}
                />
              </tr>
            )}
            {tableRows.length === 0 && (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-4 py-10 text-center text-sm text-[var(--muted)]"
                >
                  No months match the selected filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
