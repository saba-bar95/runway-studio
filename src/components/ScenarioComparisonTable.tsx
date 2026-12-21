"use client";

import { useMemo } from "react";
import {
  computeProjection,
  formatCurrency,
  formatRunway,
} from "@/lib/finance";
import type { CurrencyCode, Scenario } from "@/types/scenario";

interface ScenarioComparisonTableProps {
  scenarios: Scenario[];
  activeScenarioId: string;
  compareScenarioId: string | null;
  horizonMonths: number;
  currency: CurrencyCode;
  onSelectActive: (id: string) => void;
  onSelectCompare: (id: string | null) => void;
}

export function ScenarioComparisonTable({
  scenarios,
  activeScenarioId,
  compareScenarioId,
  horizonMonths,
  currency,
  onSelectActive,
  onSelectCompare,
}: ScenarioComparisonTableProps) {
  const rows = useMemo(() => {
    return scenarios.map((scenario) => ({
      scenario,
      projection: computeProjection(scenario, horizonMonths),
    }));
  }, [scenarios, horizonMonths]);

  const bestEndingCash = useMemo(
    () => Math.max(...rows.map((r) => r.projection.summary.endingCash)),
    [rows]
  );

  const bestEndingArr = useMemo(
    () => Math.max(...rows.map((r) => r.projection.summary.endingArr)),
    [rows]
  );

  return (
    <div
      data-testid="scenario-comparison-table"
      className="rounded-[4px] border border-[var(--border)] bg-[var(--card)]"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--border)] px-4 py-3">
        <div>
          <h3 className="font-display text-base font-medium tracking-[-0.01em] text-[var(--ink)]">
            Scenario Board Summary ({horizonMonths}-Month Horizon)
          </h3>
          <p className="text-xs text-[var(--muted)]">
            Side-by-side comparison of all {scenarios.length} scenarios in{" "}
            {currency}.
          </p>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[920px] border-collapse text-left">
          <thead className="border-b border-[var(--border)] bg-[var(--surface)]">
            <tr>
              <th className="px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--muted)]">
                Scenario
              </th>
              <th className="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--muted)]">
                Runway
              </th>
              <th className="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--muted)]">
                Ending Cash ({horizonMonths}m)
              </th>
              <th className="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--muted)]">
                Run-Rate ARR
              </th>
              <th className="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--muted)]">
                Break-Even
              </th>
              <th className="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--muted)]">
                Peak Burn
              </th>
              <th className="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--muted)]">
                Burn Multiple
              </th>
              <th className="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--muted)]">
                Growth / Churn
              </th>
              <th className="px-4 py-2.5 text-right text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--muted)]">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {rows.map(({ scenario, projection }) => {
              const { summary } = projection;
              const isActive = scenario.id === activeScenarioId;
              const isCompared = scenario.id === compareScenarioId;
              const isBestCash = summary.endingCash === bestEndingCash;
              const isBestArr = summary.endingArr === bestEndingArr;

              return (
                <tr
                  key={scenario.id}
                  className={`transition-colors hover:bg-[var(--surface)] ${
                    isActive ? "bg-[var(--verdigris-soft)]/45" : ""
                  }`}
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[var(--ink)]">
                        {scenario.name}
                      </span>
                      {isActive && (
                        <span className="rounded-[3px] bg-[var(--ink)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--surface)]">
                          Active
                        </span>
                      )}
                      {isCompared && (
                        <span className="rounded-[3px] border border-[var(--copper)]/40 bg-[var(--copper-soft)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--copper)]">
                          Baseline
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-xs font-semibold tabular">
                    <span
                      className={
                        summary.runwayMonths === null
                          ? "text-[var(--verdigris)]"
                          : summary.runwayMonths < 12
                            ? "text-[var(--copper)]"
                            : "text-[var(--ink)]"
                      }
                    >
                      {formatRunway(summary.runwayMonths, horizonMonths)}
                    </span>
                  </td>
                  <td
                    className={`px-3 py-3 text-right font-mono text-xs font-semibold tabular ${
                      summary.endingCash < 0
                        ? "text-[var(--copper)]"
                        : isBestCash
                          ? "text-[var(--verdigris)]"
                          : "text-[var(--ink)]"
                    }`}
                  >
                    {formatCurrency(summary.endingCash, currency, true)}
                  </td>
                  <td
                    className={`px-3 py-3 text-right font-mono text-xs font-semibold tabular ${
                      isBestArr ? "text-[var(--verdigris)]" : "text-[var(--ink)]"
                    }`}
                  >
                    {formatCurrency(summary.endingArr, currency, true)}
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-xs text-[var(--ink)] tabular">
                    {summary.breakEvenMonth
                      ? `Mo ${summary.breakEvenMonth}`
                      : "Beyond"}
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-xs text-[var(--muted)] tabular">
                    {formatCurrency(summary.peakMonthlyBurn, currency, true)}
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-xs text-[var(--muted)] tabular">
                    {summary.burnMultiple !== null
                      ? `${summary.burnMultiple.toFixed(2)}x`
                      : "—"}
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-xs text-[var(--muted)] tabular">
                    {scenario.assumptions.monthlyGrowthPct.toFixed(1)}% /{" "}
                    {scenario.assumptions.monthlyChurnPct.toFixed(1)}%
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      {!isActive && (
                        <button
                          type="button"
                          onClick={() => onSelectActive(scenario.id)}
                          className="rounded-[3px] border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[11px] font-medium text-[var(--ink)] hover:border-[var(--ink)]"
                        >
                          Open
                        </button>
                      )}
                      {!isActive && (
                        <button
                          type="button"
                          onClick={() =>
                            onSelectCompare(isCompared ? null : scenario.id)
                          }
                          className={`rounded-[3px] border px-2 py-1 text-[11px] font-medium ${
                            isCompared
                              ? "border-[var(--copper)] bg-[var(--copper-soft)] text-[var(--copper)]"
                              : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--ink)]"
                          }`}
                        >
                          {isCompared ? "Unpin" : "Compare"}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
