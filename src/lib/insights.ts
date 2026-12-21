import { computeProjection, formatCurrency } from "@/lib/finance";
import type {
  CurrencyCode,
  ProjectionResult,
  Scenario,
  UpdateScenarioInput,
} from "@/types/scenario";

export type InsightSeverity = "danger" | "warning" | "positive" | "info";

export interface InsightAction {
  label: string;
  toast: string;
  patch: UpdateScenarioInput;
}

export interface ScenarioInsight {
  id: string;
  severity: InsightSeverity;
  title: string;
  detail: string;
  action?: InsightAction;
}

const SEVERITY_PRIORITY: Record<InsightSeverity, number> = {
  danger: 0,
  warning: 1,
  info: 2,
  positive: 3,
};

/**
 * Pure, deterministic financial diagnostics and 1-click simulation levers
 * derived from the active scenario and its projection.
 */
export function generateScenarioInsights(
  scenario: Scenario,
  projection: ProjectionResult,
  horizonMonths: number,
  currency: CurrencyCode
): ScenarioInsight[] {
  const { assumptions, events } = scenario;
  const { summary, rows } = projection;
  const candidates: ScenarioInsight[] = [];

  // 1. Runway & Fundraising Window
  if (summary.runwayMonths !== null) {
    const fundraiseMonth = Math.max(1, Math.floor(summary.runwayMonths) - 6);
    candidates.push({
      id: "runway-window",
      severity: summary.runwayMonths < 12 ? "danger" : "warning",
      title: `Runway ends in ${summary.cashZeroMonthLabel} (${summary.runwayMonths.toFixed(1)} mo)`,
      detail: `Start fundraising by Month ${fundraiseMonth} to keep a 6-month buffer, or cut monthly burn / extend revenue growth.`,
    });
  } else if (rows.length > 0) {
    const minCashRow = rows.reduce((min, r) =>
      r.endingCash < min.endingCash ? r : min
    );
    candidates.push({
      id: "runway-positive",
      severity: "positive",
      title: `Cash-positive through ${horizonMonths} months`,
      detail: summary.breakEvenMonthLabel
        ? `Operating break-even in ${summary.breakEvenMonthLabel}; cash trough stays at ${formatCurrency(minCashRow.endingCash, currency, true)} (${minCashRow.label}).`
        : `Cash floor stays at ${formatCurrency(minCashRow.endingCash, currency, true)}.`,
    });
  }

  // 2. Negative Net Growth Warning
  if (
    assumptions.startingMrr > 0 &&
    assumptions.monthlyGrowthPct <= assumptions.monthlyChurnPct
  ) {
    const targetGrowth = Math.round((assumptions.monthlyChurnPct + 3) * 10) / 10;
    candidates.push({
      id: "net-contraction",
      severity: "danger",
      title: "Net MRR is contracting",
      detail: `Monthly growth (${assumptions.monthlyGrowthPct.toFixed(1)}%) does not exceed churn (${assumptions.monthlyChurnPct.toFixed(1)}%), eroding recurring revenue.`,
      action: {
        label: `Raise growth to ${targetGrowth.toFixed(1)}%`,
        toast: `Raised monthly growth to ${targetGrowth.toFixed(1)}% (Ctrl+Z to undo)`,
        patch: { assumptions: { monthlyGrowthPct: targetGrowth } },
      },
    });
  }

  // 3. Churn Reduction Lever
  if (assumptions.monthlyChurnPct >= 1.5) {
    const targetChurn = Math.max(
      0.5,
      Math.round((assumptions.monthlyChurnPct - 0.8) * 10) / 10
    );
    const simScenario: Scenario = {
      ...scenario,
      assumptions: {
        ...assumptions,
        monthlyChurnPct: targetChurn,
      },
    };
    const sim = computeProjection(simScenario, horizonMonths);
    const cashGain = sim.summary.endingCash - summary.endingCash;

    if (cashGain > 1_000) {
      const beNote =
        sim.summary.breakEvenMonth !== null &&
        (summary.breakEvenMonth === null ||
          sim.summary.breakEvenMonth < summary.breakEvenMonth)
          ? ` and reaches break-even in Mo ${sim.summary.breakEvenMonth}`
          : "";
      candidates.push({
        id: "churn-lever",
        severity: "info",
        title: "Churn sensitivity lever",
        detail: `Trimming churn from ${assumptions.monthlyChurnPct.toFixed(1)}% to ${targetChurn.toFixed(1)}% adds ${formatCurrency(cashGain, currency, true)} in ${horizonMonths}m ending cash${beNote}.`,
        action: {
          label: "Simulate −0.8% churn",
          toast: "Simulated lower churn (Ctrl+Z to undo)",
          patch: { assumptions: { monthlyChurnPct: targetChurn } },
        },
      });
    }
  }

  // 4. Hiring Deferral Lever
  const hasHiresInHorizon = events.some(
    (e) => e.type === "hire" && e.monthIndex <= horizonMonths
  );
  if (hasHiresInHorizon) {
    const shiftedEvents = events.map((e) =>
      e.type === "hire"
        ? { ...e, monthIndex: Math.min(horizonMonths, e.monthIndex + 3) }
        : { ...e }
    );
    const simScenario: Scenario = {
      ...scenario,
      events: shiftedEvents,
    };
    const sim = computeProjection(simScenario, horizonMonths);
    const cashGain = sim.summary.endingCash - summary.endingCash;

    if (cashGain > 1_000) {
      candidates.push({
        id: "hire-deferral",
        severity: "info",
        title: "Hiring timing impact",
        detail: `Pushing planned hires back 3 months preserves ${formatCurrency(cashGain, currency, true)} in cash over ${horizonMonths}m.`,
        action: {
          label: "Delay hires +3 mo",
          toast: "Delayed planned hires by 3 months (Ctrl+Z to undo)",
          patch: { events: shiftedEvents },
        },
      });
    }
  }

  // 5. Burn Multiple / Capital Efficiency
  if (summary.burnMultiple !== null) {
    if (summary.burnMultiple < 1.0) {
      candidates.push({
        id: "burn-efficiency",
        severity: "positive",
        title: `Strong capital efficiency (${summary.burnMultiple.toFixed(2)}x burn multiple)`,
        detail:
          "Each dollar of net new ARR costs less than $1 of net burn — healthy unit-economic leverage.",
      });
    } else if (summary.burnMultiple <= 2.0) {
      candidates.push({
        id: "burn-efficiency",
        severity: "info",
        title: `Moderate burn multiple (${summary.burnMultiple.toFixed(2)}x)`,
        detail:
          "Burn multiple is in a balanced 1.0x–2.0x growth range; watch CAC payback as headcount scales.",
      });
    } else {
      const canTrimMarketing = assumptions.marketingPctOfRev >= 10;
      const nextMarketing = Math.max(0, assumptions.marketingPctOfRev - 4);
      candidates.push({
        id: "burn-efficiency",
        severity: "warning",
        title: `High burn multiple (${summary.burnMultiple.toFixed(2)}x)`,
        detail:
          "Net burn is outpacing net new ARR. Tightening acquisition spend or OpEx will improve capital efficiency.",
        action: canTrimMarketing
          ? {
              label: "Trim marketing −4%",
              toast: "Trimmed marketing spend by 4% of revenue (Ctrl+Z to undo)",
              patch: { assumptions: { marketingPctOfRev: nextMarketing } },
            }
          : undefined,
      });
    }
  }

  // Sort by severity priority, preferring actionable info items over non-actionable ones
  candidates.sort((a, b) => {
    const pDiff = SEVERITY_PRIORITY[a.severity] - SEVERITY_PRIORITY[b.severity];
    if (pDiff !== 0) return pDiff;
    return (b.action ? 1 : 0) - (a.action ? 1 : 0);
  });

  return candidates.slice(0, 3);
}
