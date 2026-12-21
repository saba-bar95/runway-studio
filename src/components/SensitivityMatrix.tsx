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
    <div className="rounded-[4px] border border-[var(--border)] bg-[var(--card)] p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4">
        <div>
          <h3 className="font-display text-base font-medium tracking-[-0.01em] text-[var(--ink)]">
            Growth × Churn Runway Sensitivity
          </h3>
          <p className="mt-0.5 text-xs text-[var(--muted)]">
            {readOnly
              ? `Runway and ${horizonMonths}m ending cash across 25 growth and churn combinations.`
              : `Click any cell to apply that growth & churn pair to "${scenario.name}".`}
          </p>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-[var(--muted)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[2px] border border-[#0d6e63]/40 bg-[#0d6e63]/15" />
            Cash-positive
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[2px] border border-[#a16207]/40 bg-[#a16207]/15" />
            12–{horizonMonths} mo
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[2px] border border-[#b83a1b]/40 bg-[#b83a1b]/15" />
            &lt;12 mo risk
          </span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-center font-mono text-xs tabular">
          <thead>
            <tr>
              <th className="border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-left font-sans text-[11px] font-semibold text-[var(--muted)]">
                Growth ↓ / Churn →
              </th>
              {matrix.churnSteps.map((churn, cIdx) => (
                <th
                  key={`churn-${cIdx}-${churn}`}
                  className={`border border-[var(--border)] px-3 py-2 text-[11px] font-semibold ${
                    cIdx === matrix.activeChurnIdx
                      ? "bg-[var(--ink)] text-[var(--surface)]"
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
                    rIdx === matrix.activeGrowthIdx
                      ? "bg-[var(--ink)] text-[var(--surface)]"
                      : "bg-[var(--surface)] text-[var(--ink)]"
                  }`}
                >
                  {matrix.growthSteps[rIdx].toFixed(1)}% MoM
                </th>
                {row.map((cell, cIdx) => {
                  const isCurrent =
                    rIdx === matrix.activeGrowthIdx &&
                    cIdx === matrix.activeChurnIdx;
                  const tone =
                    cell.runwayMonths === null
                      ? "bg-[#0d6e63]/10 text-[#0a4f47] hover:bg-[#0d6e63]/18"
                      : cell.runwayMonths < 12
                        ? "bg-[#b83a1b]/12 text-[#862812] hover:bg-[#b83a1b]/20"
                        : "bg-[#a16207]/10 text-[#6e4204] hover:bg-[#a16207]/18";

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
                            ? "font-semibold ring-2 ring-inset ring-[var(--ink)]"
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
