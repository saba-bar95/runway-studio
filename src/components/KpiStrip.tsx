"use client";

import { useState } from "react";
import { Info } from "lucide-react";
import { formatCurrency, formatRunway } from "@/lib/finance";
import type { CurrencyCode, ScenarioSummary } from "@/types/scenario";

interface KpiStripProps {
  summary: ScenarioSummary;
  compareSummary?: ScenarioSummary | null;
  compareName?: string | null;
  horizonMonths: number;
  currency: CurrencyCode;
}

function MetricInfo({
  testId,
  formula,
}: {
  testId: string;
  formula: string;
}) {
  const [hovered, setHovered] = useState(false);
  const [pinned, setPinned] = useState(false);
  const open = hovered || pinned;

  return (
    <span
      className="relative inline-flex items-center"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <button
        type="button"
        data-testid={testId}
        aria-label="Show formula"
        aria-expanded={open}
        onClick={() => setPinned((v) => !v)}
        onBlur={() => setPinned(false)}
        className="rounded-[2px] p-0.5 text-[var(--muted)]/75 hover:text-[var(--ink)] focus:outline-none focus:ring-1 focus:ring-[var(--ink)]"
      >
        <Info className="h-[13px] w-[13px]" />
      </button>
      {open && (
        <span
          role="tooltip"
          className="absolute top-full left-0 z-20 mt-1.5 w-56 rounded-[4px] border border-[var(--ink)] bg-[var(--ink)] px-2.5 py-2 text-[11px] font-normal normal-case leading-snug tracking-normal text-[var(--surface)] shadow-md"
        >
          {formula}
        </span>
      )}
    </span>
  );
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
        className="rounded-[4px] border border-[var(--border)] bg-[var(--card)] p-4"
      >
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--muted)]">
            Cash Runway
            <MetricInfo
              testId="kpi-info-runway"
              formula="Months until ending cash crosses $0 (linearly interpolated within the cash-out month)."
            />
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
        className="rounded-[4px] border border-[var(--border)] bg-[var(--card)] p-4"
      >
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--muted)]">
          Ending Cash ({horizonMonths}m)
          <MetricInfo
            testId="kpi-info-cash"
            formula="Starting Cash + cumulative Net Cash Flow (Gross Profit − OpEx ± one-off funding/CapEx)."
          />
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
              {formatCurrency(cashDelta, currency, true)} vs{" "}
              {compareName.split(" ")[0]}
            </span>
          ) : (
            `Gross margin ${summary.endingGrossMarginPct.toFixed(0)}%`
          )}
        </p>
      </div>

      {/* Ending ARR */}
      <div
        data-testid="kpi-ending-arr"
        className="rounded-[4px] border border-[var(--border)] bg-[var(--card)] p-4"
      >
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--muted)]">
          Run-Rate ARR ({horizonMonths}m)
          <MetricInfo
            testId="kpi-info-arr"
            formula="Final month recurring revenue × 12, compounding monthly growth minus churn."
          />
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
              {formatCurrency(arrDelta, currency, true)} vs{" "}
              {compareName.split(" ")[0]}
            </span>
          ) : (
            `${formatCurrency(summary.totalRevenue, currency, true)} cum. rev`
          )}
        </p>
      </div>

      {/* Break-even Month */}
      <div
        data-testid="kpi-breakeven"
        className="rounded-[4px] border border-[var(--border)] bg-[var(--card)] p-4"
      >
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--muted)]">
          Operating Break-Even
          <MetricInfo
            testId="kpi-info-breakeven"
            formula="First month where Gross Profit ≥ Total OpEx (excluding one-off funding/CapEx)."
          />
        </span>
        <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-[var(--ink)] tabular">
          {summary.breakEvenMonth ? `Mo ${summary.breakEvenMonth}` : "Beyond"}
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
        className="rounded-[4px] border border-[var(--border)] bg-[var(--card)] p-4"
      >
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--muted)]">
          Peak Monthly Burn
          <MetricInfo
            testId="kpi-info-burn"
            formula="Largest monthly operating deficit. Burn Multiple = Total Net Burn ÷ Net New ARR."
          />
        </span>
        <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-[var(--ink)] tabular">
          {summary.peakMonthlyBurn > 0
            ? formatCurrency(summary.peakMonthlyBurn, currency, true)
            : formatCurrency(0, currency)}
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
