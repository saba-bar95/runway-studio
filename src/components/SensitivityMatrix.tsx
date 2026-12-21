"use client";

import { useMemo } from "react";
import {
  computeSensitivityMatrix,
  formatCurrency,
  formatRunway,
} from "@/lib/finance";
import type { CurrencyCode, Scenario } from "@/types/scenario";

interface SensitivityMatrixProps {
  scenario: Scenario;
  horizonMonths: number;
  currency: CurrencyCode;
  readOnly?: boolean;
  onApplyPair?: (growthPct: number, churnPct: number) => void;
}

export function SensitivityMatrix({
  scenario,
  horizonMonths,
  currency,
  readOnly = false,
  onApplyPair,
}: SensitivityMatrixProps) {
  const matrix = useMemo(
    () => computeSensitivityMatrix(scenario, horizonMonths),
    [scenario, horizonMonths]
  );

  return (
    <div className="rounded-lg border border-[var(--border)] bg-[var(--card)] p-5 shadow-[0_1px_2px_rgba(22,20,16,0.04)]">
      <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4">
        <div>
          <h3 className="font-display text-base font-bold tracking-tight text-[var(--ink)]">
            Growth × Churn Runway Sensitivity
          </h3>
          <p className="mt-0.5 text-xs text-[var(--muted)]">
            {readOnly
              ? `Runway and ${horizonMonths}m ending cash across 25 growth/churn combinations.`
              : `Click any cell to apply that growth & churn pair to "${scenario.name}" (undoable with Ctrl+Z).`}
          </p>
        </div>
        <div className="flex items-center gap-3 font-mono text-[11px] text-[var(--muted)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#1c6b5e]/20 border border-[#1c6b5e]/40" />
            Cash-positive
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#b46a0e]/15 border border-[#b46a0e]/40" />
            12–{horizonMonths} mo
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#a93718]/18 border border-[#a93718]/40" />
            &lt;12 mo risk
          </span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-center font-mono text-xs tabular">
          <thead>
            <tr>
              <th className="border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-left text-[11px] font-semibold text-[var(--muted)]">
                Growth ↓ / Churn →
              </th>
              {matrix.churnSteps.map((churn, cIdx) => (
                <th
                  key={`churn-${cIdx}-${churn}`}
                  className={`border border-[var(--border)] px-3 py-2 text-[11px] font-semibold ${
                    cIdx === 2
                      ? "bg-[#161410] text-[#fcfaf5]"
                      : "bg-[var(--surface)] text-[var(--ink)]"
                  }`}
                >
                  {churn.toFixed(1)}%
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {matrix.cells.map((row, rIdx) => (
              <tr key={`row-${rIdx}`}>
                <th
                  className={`border border-[var(--border)] px-3 py-2.5 text-left text-[11px] font-semibold ${
                    rIdx === 2
                      ? "bg-[#161410] text-[#fcfaf5]"
                      : "bg-[var(--surface)] text-[var(--ink)]"
                  }`}
                >
                  {matrix.growthSteps[rIdx].toFixed(1)}% MoM
                </th>
                {row.map((cell, cIdx) => {
                  const isCurrent = rIdx === 2 && cIdx === 2;
                  const tone =
                    cell.runwayMonths === null
                      ? "bg-[#1c6b5e]/12 text-[#124b42] hover:bg-[#1c6b5e]/20"
                      : cell.runwayMonths < 12
                        ? "bg-[#a93718]/14 text-[#7c240d] hover:bg-[#a93718]/22"
                        : "bg-[#b46a0e]/10 text-[#6d3e06] hover:bg-[#b46a0e]/18";

                  return (
                    <td
                      key={`cell-${rIdx}-${cIdx}`}
                      className="border border-[var(--border)] p-0"
                    >
                      <button
                        type="button"
                        disabled={readOnly}
                        onClick={() =>
                          onApplyPair?.(cell.growthPct, cell.churnPct)
                        }
                        className={`flex w-full flex-col items-center justify-center px-2.5 py-2.5 transition ${tone} ${
                          isCurrent
                            ? "ring-2 ring-inset ring-[var(--ink)] font-semibold"
                            : ""
                        } ${readOnly ? "cursor-default" : "cursor-pointer"}`}
                      >
                        <span className="text-xs font-semibold">
                          {formatRunway(cell.runwayMonths, horizonMonths)}
                        </span>
                        <span className="mt-0.5 text-[10px] opacity-80">
                          {formatCurrency(cell.endingCash, currency, true)}
                        </span>
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
