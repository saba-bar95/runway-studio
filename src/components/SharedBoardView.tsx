"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Eye } from "lucide-react";
import { computeProjection } from "@/lib/finance";
import { useCommentsQuery, useScenarioQuery } from "@/hooks/useScenarios";
import { useRealtimeSync } from "@/hooks/useRealtimeSync";
import { KpiStrip } from "@/components/KpiStrip";
import { ChartsPanel } from "@/components/ChartsPanel";
import { ProjectionGrid } from "@/components/ProjectionGrid";
import { SensitivityMatrix } from "@/components/SensitivityMatrix";
import { InsightsPanel } from "@/components/InsightsPanel";
import { CURRENCY_RATES, type CurrencyCode } from "@/types/scenario";

export function SharedBoardView({ scenarioId }: { scenarioId: string }) {
  useRealtimeSync();
  const { data: scenario } = useScenarioQuery(scenarioId);
  const { data: comments = [] } = useCommentsQuery(scenarioId);
  const [horizonMonths, setHorizonMonths] = useState<12 | 24 | 36>(24);
  const [currency, setCurrency] = useState<CurrencyCode>("USD");

  const projection = useMemo(() => {
    if (!scenario) return null;
    return computeProjection(scenario, horizonMonths);
  }, [scenario, horizonMonths]);

  if (!scenario || !projection) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="text-sm text-[var(--muted)]">Scenario board not found.</p>
        <Link
          href="/"
          className="rounded-[4px] bg-[var(--ink)] px-3 py-1.5 text-xs font-medium text-[var(--surface)]"
        >
          Back to Runway Studio
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-14">
      <header className="border-b border-[var(--border)] bg-[var(--card)]">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-4 lg:px-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-[3px] border border-[var(--verdigris)]/35 bg-[var(--verdigris-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--verdigris)]">
                <Eye className="h-3 w-3" />
                Live Read-Only Board
              </span>
              <span className="font-mono text-[11px] text-[var(--muted)]">
                rev {scenario.version}
              </span>
            </div>
            <h1 className="font-display text-2xl font-medium tracking-[-0.015em] text-[var(--ink)]">
              {scenario.name}
            </h1>
            <p className="max-w-2xl text-xs text-[var(--muted)]">
              {scenario.description}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
            <div className="inline-flex rounded-[4px] border border-[var(--border)] bg-[var(--surface)] p-0.5">
              {([12, 24, 36] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setHorizonMonths(m)}
                  className={`rounded-[3px] px-2 py-1 ${
                    horizonMonths === m
                      ? "bg-[var(--ink)] text-[var(--surface)]"
                      : "text-[var(--muted)]"
                  }`}
                >
                  {m}m
                </button>
              ))}
            </div>

            <div className="inline-flex rounded-[4px] border border-[var(--border)] bg-[var(--surface)] p-0.5">
              {(Object.keys(CURRENCY_RATES) as CurrencyCode[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setCurrency(code)}
                  className={`rounded-[3px] px-2 py-1 ${
                    currency === code
                      ? "bg-[var(--verdigris)] text-white"
                      : "text-[var(--muted)]"
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>

            <Link
              href="/"
              className="inline-flex items-center gap-1 rounded-[4px] border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 font-sans text-xs font-medium text-[var(--ink)] hover:border-[var(--border-strong)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Open Workspace
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] space-y-5 px-4 pt-6 lg:px-6">
        <KpiStrip
          summary={projection.summary}
          horizonMonths={horizonMonths}
          currency={currency}
        />

        <InsightsPanel
          scenario={scenario}
          projection={projection}
          horizonMonths={horizonMonths}
          currency={currency}
          readOnly
        />

        <ChartsPanel
          scenario={scenario}
          rows={projection.rows}
          summary={projection.summary}
          currency={currency}
        />

        <SensitivityMatrix
          scenario={scenario}
          horizonMonths={horizonMonths}
          currency={currency}
          readOnly
        />

        <ProjectionGrid
          scenario={scenario}
          rows={projection.rows}
          currency={currency}
          readOnly
        />

        {comments.length > 0 && (
          <section className="rounded-[4px] border border-[var(--border)] bg-[var(--card)] p-5">
            <h2 className="font-display text-base font-medium text-[var(--ink)]">
              Assumption Notes ({comments.length})
            </h2>
            <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {comments.map((c) => (
                <div
                  key={c.id}
                  className="rounded-[4px] border border-[var(--border)] bg-[var(--surface)] p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--ink)]">
                      {c.author}
                    </span>
                    {c.metricTag && (
                      <span className="rounded-[3px] border border-[var(--border)] bg-[var(--paper)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--verdigris)]">
                        {c.metricTag}
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-xs text-[var(--ink)]/90">
                    {c.body}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
