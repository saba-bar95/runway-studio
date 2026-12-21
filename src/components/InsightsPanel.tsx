"use client";

import { useMemo, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import {
  generateScenarioInsights,
  type InsightSeverity,
} from "@/lib/insights";
import type {
  CurrencyCode,
  ProjectionResult,
  Scenario,
  UpdateScenarioInput,
} from "@/types/scenario";

interface InsightsPanelProps {
  scenario: Scenario;
  projection: ProjectionResult;
  horizonMonths: number;
  currency: CurrencyCode;
  readOnly?: boolean;
  onApplyPatch?: (patch: UpdateScenarioInput, toast: string) => void;
}

const BORDER_BY_SEVERITY: Record<InsightSeverity, string> = {
  danger: "border-l-[var(--copper)]",
  warning: "border-l-[var(--amber)]",
  positive: "border-l-[var(--verdigris)]",
  info: "border-l-[var(--ink)]",
};

const LABEL_BY_SEVERITY: Record<InsightSeverity, string> = {
  danger: "text-[var(--copper)]",
  warning: "text-[var(--amber)]",
  positive: "text-[var(--verdigris)]",
  info: "text-[var(--ink)]",
};

export function InsightsPanel({
  scenario,
  projection,
  horizonMonths,
  currency,
  readOnly = false,
  onApplyPatch,
}: InsightsPanelProps) {
  const [collapsed, setCollapsed] = useState(false);

  const insights = useMemo(
    () =>
      generateScenarioInsights(scenario, projection, horizonMonths, currency),
    [scenario, projection, horizonMonths, currency]
  );

  const { assumptions } = scenario;

  return (
    <section
      data-testid="insights-panel"
      aria-label="Model Insights and Recommendations"
      className="rounded-[4px] border border-[var(--border)] bg-[var(--card)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <h2 className="font-display text-sm font-medium text-[var(--ink)]">
            Model Insights &amp; Recommendations
          </h2>
          <span className="font-mono text-[11px] text-[var(--muted)]">
            {insights.length} {insights.length === 1 ? "signal" : "signals"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {!readOnly && onApplyPatch && (
            <div className="flex flex-wrap items-center gap-1.5 pr-1">
              <span className="hidden text-[11px] text-[var(--muted)] sm:inline">
                Stress-test:
              </span>
              <button
                type="button"
                data-testid="stress-churn-btn"
                onClick={() =>
                  onApplyPatch(
                    {
                      assumptions: {
                        monthlyChurnPct: Math.min(
                          50,
                          Math.round((assumptions.monthlyChurnPct + 2) * 10) /
                            10
                        ),
                      },
                    },
                    "Stress-test: Churn +2% (Ctrl+Z to undo)"
                  )
                }
                className="rounded-[3px] border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 font-mono text-[11px] text-[var(--ink)] hover:border-[var(--border-strong)] hover:bg-[var(--paper)]"
              >
                Churn +2%
              </button>
              <button
                type="button"
                data-testid="stress-growth-btn"
                onClick={() =>
                  onApplyPatch(
                    {
                      assumptions: {
                        monthlyGrowthPct: Math.max(
                          -50,
                          Math.round((assumptions.monthlyGrowthPct - 3) * 10) /
                            10
                        ),
                      },
                    },
                    "Stress-test: Growth −3% (Ctrl+Z to undo)"
                  )
                }
                className="rounded-[3px] border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 font-mono text-[11px] text-[var(--ink)] hover:border-[var(--border-strong)] hover:bg-[var(--paper)]"
              >
                Growth −3%
              </button>
              <button
                type="button"
                data-testid="stress-opex-btn"
                onClick={() =>
                  onApplyPatch(
                    {
                      assumptions: {
                        fixedOpex: Math.round(assumptions.fixedOpex * 0.85),
                      },
                    },
                    "Simulated OpEx −15% (Ctrl+Z to undo)"
                  )
                }
                className="rounded-[3px] border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 font-mono text-[11px] text-[var(--ink)] hover:border-[var(--border-strong)] hover:bg-[var(--paper)]"
              >
                OpEx −15%
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-expanded={!collapsed}
            aria-label={collapsed ? "Expand insights" : "Collapse insights"}
            className="rounded-[3px] p-1 text-[var(--muted)] hover:bg-[var(--paper)] hover:text-[var(--ink)]"
          >
            {collapsed ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronUp className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="grid grid-cols-1 gap-3 border-t border-[var(--border)] p-4 md:grid-cols-3">
          {insights.map((item) => (
            <div
              key={item.id}
              className={`flex flex-col justify-between gap-2.5 rounded-[3px] border border-[var(--border)] border-l-[3px] bg-[var(--surface)] p-3 ${BORDER_BY_SEVERITY[item.severity]}`}
            >
              <div>
                <p
                  className={`text-xs font-semibold ${LABEL_BY_SEVERITY[item.severity]}`}
                >
                  {item.title}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
                  {item.detail}
                </p>
              </div>

              {!readOnly && item.action && onApplyPatch && (
                <div>
                  <button
                    type="button"
                    data-testid={`insight-action-${item.id}`}
                    onClick={() =>
                      onApplyPatch(item.action!.patch, item.action!.toast)
                    }
                    className="rounded-[3px] border border-[var(--border-strong)] bg-[var(--card)] px-2.5 py-1 font-mono text-[11px] font-medium text-[var(--ink)] transition hover:border-[var(--ink)] hover:bg-[var(--paper)]"
                  >
                    {item.action.label}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
