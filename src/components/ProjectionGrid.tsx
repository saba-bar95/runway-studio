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
import {
  parseFinancialNumber,
  sanitizeNumericDraft,
} from "@/lib/numberInput";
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
  const cancelledRef = useRef(false);

  const displayedRounded = Math.round(convertFromUsd(valueUsd, currency));

  const startEdit = () => {
    if (readOnly) return;
    cancelledRef.current = false;
    setDraft(String(displayedRounded));
    setEditing(true);
  };

  const commit = () => {
    if (cancelledRef.current) {
      cancelledRef.current = false;
      setEditing(false);
      return;
    }
    setEditing(false);

    if (draft.trim() === "") {
      if (isOverridden) {
        onCommit?.(monthIndex, field, undefined);
      }
      return;
    }

    const parsed = parseFinancialNumber(draft, {
      allowNegative: false,
      allowDecimal: true,
      min: 0,
      max: 100_000_000,
    });
    if (parsed === null) return;

    // Skip no-op edits when user clicked in and blurred without changing the displayed value
    if (!isOverridden && Math.abs(parsed - displayedRounded) < 0.01) {
      return;
    }

    const usdVal = Math.round(convertToUsd(parsed, currency) * 100) / 100;
    onCommit?.(monthIndex, field, usdVal);
  };

  if (editing) {
    return (
      <input
        autoFocus
        data-testid={`cell-input-${monthIndex}-${field}`}
        type="text"
        inputMode="decimal"
        value={draft}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) =>
          setDraft(
            sanitizeNumericDraft(e.target.value, {
              allowNegative: false,
              allowDecimal: true,
            })
          )
        }
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            e.currentTarget.blur();
          } else if (e.key === "Escape") {
            e.preventDefault();
            cancelledRef.current = true;
            e.currentTarget.blur();
          }
        }}
        className="w-full rounded-[3px] border border-[var(--ink)] bg-white px-1.5 py-0.5 text-right font-mono text-xs text-[var(--ink)] outline-none tabular"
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
        className={`relative w-full rounded-[3px] px-1.5 py-0.5 text-right font-mono text-xs tabular transition ${
          readOnly
            ? "cursor-default"
            : "cursor-pointer hover:bg-[#141413]/[0.06] focus:outline-none focus:ring-1 focus:ring-[var(--ink)]"
        } ${
          isOverridden
            ? "bg-[var(--copper-soft)] font-semibold text-[var(--copper)]"
            : "text-[var(--ink)]"
        }`}
      >
        {isOverridden && (
          <span
            aria-label="Overridden"
            className="absolute top-1 left-1 h-1.5 w-1.5 rounded-full bg-[var(--copper)]"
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
          className="rounded-[3px] p-0.5 text-[var(--copper)] opacity-75 hover:bg-[var(--copper-soft)] hover:opacity-100"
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
    return Object.values(scenario.overrides).reduce(
      (acc, ov: MonthOverride) => {
        let c = 0;
        if (ov.revenue !== undefined) c++;
        if (ov.payroll !== undefined) c++;
        if (ov.fixedOpex !== undefined) c++;
        return acc + c;
      },
      0
    );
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
        size: 102,
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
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
          <span
            className={
              readOnly
                ? undefined
                : "border-b border-dotted border-[var(--border-strong)] pb-0.5"
            }
          >
            Revenue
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
          <span
            className={
              readOnly
                ? undefined
                : "border-b border-dotted border-[var(--border-strong)] pb-0.5"
            }
          >
            Payroll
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
          <span
            className={
              readOnly
                ? undefined
                : "border-b border-dotted border-[var(--border-strong)] pb-0.5"
            }
          >
            Fixed OpEx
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
        header: "Events",
        size: 180,
        cell: ({ row }) =>
          row.original.eventLabels.length > 0 ? (
            <div className="flex flex-wrap gap-1">
              {row.original.eventLabels.map((lbl, idx) => (
                <span
                  key={`${row.original.monthIndex}-${idx}`}
                  className="inline-block max-w-[165px] truncate rounded-[3px] border border-[var(--border)] bg-[var(--paper)] px-1.5 py-0.5 text-[11px] text-[var(--ink)]"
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
    initialRect: { width: 1060, height: 460 },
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
    <div className="rounded-[4px] border border-[var(--border)] bg-[var(--card)]">
      {/* Grid Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] px-4 py-3">
        <div>
          <h3 className="font-display text-base font-medium tracking-[-0.01em] text-[var(--ink)]">
            Monthly Cash-Flow Ledger
          </h3>
          <p className="text-xs text-[var(--muted)]">
            {filteredRows.length} of {rows.length} months
            {!readOnly &&
              " · Click underlined columns (Revenue, Payroll, Fixed OpEx) to override"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-[4px] border border-[var(--border)] bg-[var(--surface)] p-0.5 text-xs">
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
                className={`rounded-[3px] px-2 py-1 font-medium transition ${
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
              className="inline-flex items-center gap-1 rounded-[4px] border border-[var(--copper)]/35 bg-[var(--copper-soft)] px-2.5 py-1.5 text-xs font-medium text-[var(--copper)] hover:bg-[var(--copper)]/15"
            >
              <RotateCcw className="h-3 w-3" />
              Reset overrides
            </button>
          )}

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-[4px] border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--ink)] hover:border-[var(--border-strong)] hover:bg-[var(--paper)]"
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
                    className={`px-3 py-2.5 text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--muted)] ${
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
                <td
                  style={{ height: `${paddingTop}px` }}
                  colSpan={columns.length}
                />
              </tr>
            )}
            {virtualItems.map((virtualRow) => {
              const row = tableRows[virtualRow.index];
              const negCash = row.original.endingCash <= 0;
              return (
                <tr
                  key={row.id}
                  className={`h-[40px] transition-colors hover:bg-[var(--surface)] ${
                    negCash ? "bg-[var(--copper-soft)]/50" : ""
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
