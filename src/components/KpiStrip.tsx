"use client";

import {
  formatCurrency,
  formatRunway,
} from "@/lib/finance";
import type { CurrencyCode, ScenarioSummary } from "@/types/scenario";

interface KpiStripProps {
  summary: ScenarioSummary;
  compareSummary?: ScenarioSummary | null;
  compareName?: string | null;
  horizonMonths: number;
  currency: CurrencyCode;
}

export function KpiStrip({
  summary,
  compareSummary,
  compareName,
  horizonMonths,
  currency,
}: KpiStripProps) {
  const cashDelta =
    compareSummary !== undefined && compareSummary !== null
      ? summary.endingCash - compareSummary.endingCash
      : null;

  const arrDelta =
    compareSummary !== undefined && compareSummary !== null
      ? summary.endingArr - compareSummary.endingArr
      : null;

  const runwayHealthy =
    summary.runwayMonths === null || summary.runwayMonths >= 18;
  const runwayDanger =
    summary.runwayMonths !== null && summary.runwayMonths < 12;

  return (
    <section
      aria-label="Key financial metrics"
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5"
    >
      {/* Runway */}
      <div
        data-testid="kpi-runway"
        className="rounded-lg border border-[var(--border)] bg-[var(--card)] p-4 shadow-[0_1px_2px_rgba(22,20,16,0.04)]"
      >
        <div className="flex items-center justify-between">
          <span className="font-mono text-[11px] font-medium uppercase tracking-[0.07em] text-[var(--muted)]">
            Cash Runway
          </span>
          <span
            className={`inline-block h-2 w-2 rounded-full ${
              runwayDanger
                ? "bg-[var(--copper)]"
                : runwayHealthy
                  ? "bg-[var(--verdigris)]"
                  : "bg-[var(--amber)]"
            }`}
          />
        </div>
        <p
          className={`mt-2 font-mono text-2xl font-semibold tracking-tight tabular ${
            runwayDanger
              ? "text-[var(--copper)]"
              : runwayHealthy
                ? "text-[var(--verdigris)]"
                : "text-[var(--ink)]"
          }`}
        >
          {formatRunway(summary.runwayMonths, horizonMonths)}
        </p>
        <p className="mt-1 text-xs text-[var(--muted)]">
          {summary.cashZeroMonthLabel
            ? `Cash-out in ${summary.cashZeroMonthLabel}`
            : "Cash-positive across horizon"}
        </p>
      </div>

      {/* Ending Cash */}
      <div
        data-testid="kpi-ending-cash"
        className="rounded-lg border border-[var(--border)] bg-[var(--card)] p-4 shadow-[0_1px_2px_rgba(22,20,16,0.04)]"
      >
        <span className="font-mono text-[11px] font-medium uppercase tracking-[0.07em] text-[var(--muted)]">
          Ending Cash ({horizonMonths}m)
        </span>
        <p
          className={`mt-2 font-mono text-2xl font-semibold tracking-tight tabular ${
            summary.endingCash < 0 ? "text-[var(--copper)]" : "text-[var(--ink)]"
          }`}
        >
          {formatCurrency(summary.endingCash, currency, true)}
        </p>
        <p className="mt-1 font-mono text-[11px] tabular text-[var(--muted)]">
          {cashDelta !== null && compareName ? (
            <span
              className={
                cashDelta >= 0
                  ? "text-[var(--verdigris)]"
                  : "text-[var(--copper)]"
              }
            >
              {cashDelta >= 0 ? "+" : ""}
              {formatCurrency(cashDelta, currency, true)} vs {compareName.split(" ")[0]}
            </span>
          ) : (
            `Gross margin ${summary.endingGrossMarginPct.toFixed(0)}%`
          )}
        </p>
      </div>

      {/* Ending ARR */}
      <div
        data-testid="kpi-ending-arr"
        className="rounded-lg border border-[var(--border)] bg-[var(--card)] p-4 shadow-[0_1px_2px_rgba(22,20,16,0.04)]"
      >
        <span className="font-mono text-[11px] font-medium uppercase tracking-[0.07em] text-[var(--muted)]">
          Run-Rate ARR ({horizonMonths}m)
        </span>
        <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-[var(--ink)] tabular">
          {formatCurrency(summary.endingArr, currency, true)}
        </p>
        <p className="mt-1 font-mono text-[11px] tabular text-[var(--muted)]">
          {arrDelta !== null && compareName ? (
            <span
              className={
                arrDelta >= 0
                  ? "text-[var(--verdigris)]"
                  : "text-[var(--copper)]"
              }
            >
              {arrDelta >= 0 ? "+" : ""}
              {formatCurrency(arrDelta, currency, true)} vs {compareName.split(" ")[0]}
            </span>
          ) : (
            `${formatCurrency(summary.totalRevenue, currency, true)} cum. rev`
          )}
        </p>
      </div>

      {/* Break-even Month */}
      <div
        data-testid="kpi-breakeven"
        className="rounded-lg border border-[var(--border)] bg-[var(--card)] p-4 shadow-[0_1px_2px_rgba(22,20,16,0.04)]"
      >
        <span className="font-mono text-[11px] font-medium uppercase tracking-[0.07em] text-[var(--muted)]">
          Operating Break-Even
        </span>
        <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-[var(--ink)] tabular">
          {summary.breakEvenMonth
            ? `Mo ${summary.breakEvenMonth}`
            : "Beyond"}
        </p>
        <p className="mt-1 text-xs text-[var(--muted)]">
          {summary.breakEvenMonthLabel
            ? `Turns profitable in ${summary.breakEvenMonthLabel}`
            : `Not reached within ${horizonMonths}m`}
        </p>
      </div>

      {/* Peak Burn / Burn Multiple */}
      <div
        data-testid="kpi-burn"
        className="rounded-lg border border-[var(--border)] bg-[var(--card)] p-4 shadow-[0_1px_2px_rgba(22,20,16,0.04)]"
      >
        <span className="font-mono text-[11px] font-medium uppercase tracking-[0.07em] text-[var(--muted)]">
          Peak Monthly Burn
        </span>
        <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-[var(--ink)] tabular">
          {summary.peakMonthlyBurn > 0
            ? formatCurrency(summary.peakMonthlyBurn, currency, true)
            : "$0"}
        </p>
        <p className="mt-1 font-mono text-[11px] text-[var(--muted)] tabular">
          {summary.burnMultiple !== null
            ? `Burn multiple: ${summary.burnMultiple.toFixed(2)}x`
            : "Self-sustaining growth"}
        </p>
      </div>
    </section>
  );
}
