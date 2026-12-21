import {
  CURRENCY_RATES,
  type CurrencyCode,
  type MonthProjection,
  type ProjectionResult,
  type Scenario,
  type ScenarioSummary,
  type SensitivityCell,
} from "@/types/scenario";

const MONTH_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export function addMonthsToYm(startYm: string, offset: number): {
  monthKey: string;
  label: string;
} {
  const [yStr, mStr] = startYm.split("-");
  const baseYear = Number(yStr) || 2027;
  const baseMonth = (Number(mStr) || 1) - 1;
  const totalMonths = baseYear * 12 + baseMonth + offset;
  const year = Math.floor(totalMonths / 12);
  const monthIdx = ((totalMonths % 12) + 12) % 12;
  const monthKey = `${year}-${String(monthIdx + 1).padStart(2, "0")}`;
  const label = `${MONTH_SHORT[monthIdx]} ${String(year).slice(-2)}`;
  return { monthKey, label };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Pure deterministic monthly P&L and cash-flow projection engine.
 * All internal figures are calculated in base USD and converted at presentation time.
 */
export function computeProjection(
  scenario: Scenario,
  horizonMonths = 24
): ProjectionResult {
  const { assumptions, events, overrides } = scenario;
  const months = Math.max(1, Math.min(60, Math.floor(horizonMonths)));

  const rows: MonthProjection[] = [];
  let cash = assumptions.startingCash;
  let mrr = assumptions.startingMrr;
  let cumulativeRevenue = 0;

  let runwayMonths: number | null = null;
  let cashZeroMonthLabel: string | null = null;
  let breakEvenMonth: number | null = null;
  let breakEvenMonthLabel: string | null = null;
  let peakMonthlyBurn = 0;
  let burnSum = 0;
  let burnCount = 0;
  let recurringHirePayrollDelta = 0;

  for (let i = 1; i <= months; i++) {
    const { monthKey, label } = addMonthsToYm(assumptions.startDate, i - 1);
    const override = overrides[String(i)];
    const monthEvents = events.filter((e) => e.monthIndex === i);

    let oneOffCashImpact = 0;
    const eventLabels: string[] = [];

    for (const ev of monthEvents) {
      eventLabels.push(ev.label);
      if (ev.type === "hire") {
        recurringHirePayrollDelta += ev.amount;
      } else if (ev.type === "funding") {
        oneOffCashImpact += ev.amount;
      } else {
        oneOffCashImpact -= ev.amount;
      }
    }

    const churnedMrr = i === 1 ? 0 : mrr * (assumptions.monthlyChurnPct / 100);
    const newMrr = i === 1 ? 0 : mrr * (assumptions.monthlyGrowthPct / 100);
    const computedRevenue = i === 1 ? mrr : Math.max(0, mrr + newMrr - churnedMrr);

    const hasRevenueOverride = override?.revenue !== undefined;
    const revenue = hasRevenueOverride ? override.revenue! : computedRevenue;
    mrr = revenue;

    const grossMarginRatio = assumptions.grossMarginPct / 100;
    const cogs = revenue * (1 - grossMarginRatio);
    const grossProfit = revenue - cogs;

    const computedPayroll =
      assumptions.headcount * assumptions.avgLoadedSalary +
      recurringHirePayrollDelta;
    const hasPayrollOverride = override?.payroll !== undefined;
    const payroll = hasPayrollOverride ? override.payroll! : computedPayroll;

    const hasOpexOverride = override?.fixedOpex !== undefined;
    const fixedOpex = hasOpexOverride
      ? override.fixedOpex!
      : assumptions.fixedOpex;

    const marketingOpex = revenue * (assumptions.marketingPctOfRev / 100);
    const totalOpex = payroll + fixedOpex + marketingOpex;

    const operatingCashFlow = grossProfit - totalOpex;
    const netCashFlow = operatingCashFlow + oneOffCashImpact;
    const startingCash = cash;
    const endingCash = startingCash + netCashFlow;
    cash = endingCash;
    cumulativeRevenue += revenue;

    if (operatingCashFlow < 0) {
      const burn = Math.abs(operatingCashFlow);
      if (burn > peakMonthlyBurn) peakMonthlyBurn = burn;
      burnSum += burn;
      burnCount += 1;
    }

    if (breakEvenMonth === null && operatingCashFlow >= 0) {
      breakEvenMonth = i;
      breakEvenMonthLabel = label;
    }

    if (runwayMonths === null && endingCash <= 0) {
      // Interpolate fractional month when cash crosses zero
      const fraction =
        netCashFlow < 0 && startingCash > 0
          ? Math.max(0, Math.min(1, startingCash / Math.abs(netCashFlow)))
          : 0;
      runwayMonths = round2(i - 1 + fraction);
      cashZeroMonthLabel = label;
    }

    rows.push({
      monthIndex: i,
      monthKey,
      label,
      startingCash: round2(startingCash),
      newMrr: round2(newMrr),
      churnedMrr: round2(churnedMrr),
      revenue: round2(revenue),
      cogs: round2(cogs),
      grossProfit: round2(grossProfit),
      grossMarginPct: revenue > 0 ? round2((grossProfit / revenue) * 100) : 0,
      payroll: round2(payroll),
      fixedOpex: round2(fixedOpex),
      marketingOpex: round2(marketingOpex),
      oneOffCashImpact: round2(oneOffCashImpact),
      totalOpex: round2(totalOpex),
      netCashFlow: round2(netCashFlow),
      endingCash: round2(endingCash),
      cumulativeRevenue: round2(cumulativeRevenue),
      isOverridden: {
        revenue: hasRevenueOverride,
        payroll: hasPayrollOverride,
        fixedOpex: hasOpexOverride,
      },
      eventLabels,
    });
  }

  const lastRow = rows[rows.length - 1];
  const netNewArr = (lastRow.revenue - assumptions.startingMrr) * 12;
  const totalNetBurn = rows.reduce(
    (acc, r) => (r.netCashFlow < 0 ? acc + Math.abs(r.netCashFlow) : acc),
    0
  );
  const burnMultiple =
    netNewArr > 0 && totalNetBurn > 0
      ? round2(totalNetBurn / netNewArr)
      : null;

  const overrideCount = Object.values(overrides).reduce((acc, ov) => {
    let c = 0;
    if (ov.revenue !== undefined) c++;
    if (ov.payroll !== undefined) c++;
    if (ov.fixedOpex !== undefined) c++;
    return acc + c;
  }, 0);

  const summary: ScenarioSummary = {
    runwayMonths,
    cashZeroMonthLabel,
    breakEvenMonth,
    breakEvenMonthLabel,
    endingCash: lastRow.endingCash,
    endingArr: round2(lastRow.revenue * 12),
    totalRevenue: lastRow.cumulativeRevenue,
    peakMonthlyBurn: round2(peakMonthlyBurn),
    avgMonthlyBurn: burnCount > 0 ? round2(burnSum / burnCount) : 0,
    endingGrossMarginPct: lastRow.grossMarginPct,
    burnMultiple,
    overrideCount,
  };

  return { rows, summary };
}

/**
 * Builds 5 strictly increasing non-negative steps centered near `base` without duplicates.
 */
function buildCenteredSteps(base: number, step: number, minVal: number): {
  steps: number[];
  activeIndex: number;
} {
  const idealStart = base - 2 * step;
  const start = Math.max(minVal, idealStart);
  const steps: number[] = [];
  for (let i = 0; i < 5; i++) {
    steps.push(round2(start + i * step));
  }
  // Find index closest to base (or exact match)
  let activeIndex = 0;
  let bestDiff = Infinity;
  for (let i = 0; i < steps.length; i++) {
    const diff = Math.abs(steps[i] - base);
    if (diff < bestDiff) {
      bestDiff = diff;
      activeIndex = i;
    }
  }
  steps[activeIndex] = round2(base);
  // Ensure strict ascending order in case base sits right between grid points
  for (let i = activeIndex - 1; i >= 0; i--) {
    steps[i] = round2(Math.max(minVal, steps[i + 1] - step));
  }
  for (let i = activeIndex + 1; i < 5; i++) {
    steps[i] = round2(steps[i - 1] + step);
  }
  return { steps, activeIndex };
}

/**
 * Generates a 5x5 Growth vs. Churn sensitivity matrix centered on the scenario's assumptions.
 */
export function computeSensitivityMatrix(
  scenario: Scenario,
  horizonMonths = 24
): {
  growthSteps: number[];
  churnSteps: number[];
  activeGrowthIdx: number;
  activeChurnIdx: number;
  cells: SensitivityCell[][];
} {
  const baseGrowth = scenario.assumptions.monthlyGrowthPct;
  const baseChurn = scenario.assumptions.monthlyChurnPct;

  const { steps: growthSteps, activeIndex: activeGrowthIdx } =
    buildCenteredSteps(baseGrowth, 2, -10);
  const { steps: churnSteps, activeIndex: activeChurnIdx } =
    buildCenteredSteps(baseChurn, 1, 0);

  const cells: SensitivityCell[][] = growthSteps.map((growthPct) =>
    churnSteps.map((churnPct) => {
      const variant: Scenario = {
        ...scenario,
        assumptions: {
          ...scenario.assumptions,
          monthlyGrowthPct: growthPct,
          monthlyChurnPct: churnPct,
        },
      };
      const { summary } = computeProjection(variant, horizonMonths);
      return {
        growthPct,
        churnPct,
        runwayMonths: summary.runwayMonths,
        endingCash: summary.endingCash,
      };
    })
  );

  return {
    growthSteps,
    churnSteps,
    activeGrowthIdx,
    activeChurnIdx,
    cells,
  };
}

export function convertFromUsd(amountUsd: number, currency: CurrencyCode): number {
  return amountUsd * CURRENCY_RATES[currency].rateFromUsd;
}

export function convertToUsd(amountDisplay: number, currency: CurrencyCode): number {
  return amountDisplay / CURRENCY_RATES[currency].rateFromUsd;
}

export function formatCurrency(
  amountUsd: number,
  currency: CurrencyCode,
  compact = false
): string {
  const value = convertFromUsd(amountUsd, currency);
  const symbol = CURRENCY_RATES[currency].symbol;
  const sign = value < 0 ? "-" : "";
  const abs = Math.abs(value);

  if (compact) {
    if (abs >= 1_000_000) {
      return `${sign}${symbol}${(abs / 1_000_000).toFixed(2)}M`;
    }
    if (abs >= 1_000) {
      return `${sign}${symbol}${(abs / 1_000).toFixed(1)}k`;
    }
    return `${sign}${symbol}${Math.round(abs).toLocaleString("en-US")}`;
  }

  return `${sign}${symbol}${Math.round(abs).toLocaleString("en-US")}`;
}

export function formatRunway(
  runwayMonths: number | null,
  horizonMonths: number
): string {
  if (runwayMonths === null) {
    return `${horizonMonths}+ mo`;
  }
  return `${runwayMonths.toFixed(1)} mo`;
}

export function exportProjectionToCsv(
  scenario: Scenario,
  rows: MonthProjection[],
  currency: CurrencyCode
): string {
  const rate = CURRENCY_RATES[currency].rateFromUsd;
  const header = [
    "Month",
    "Date",
    `Starting Cash (${currency})`,
    `Revenue (${currency})`,
    `COGS (${currency})`,
    `Gross Profit (${currency})`,
    `Payroll (${currency})`,
    `Fixed OpEx (${currency})`,
    `Marketing (${currency})`,
    `One-Off Cash Impact (${currency})`,
    `Net Cash Flow (${currency})`,
    `Ending Cash (${currency})`,
    "Events",
  ].join(",");

  const body = rows.map((r) =>
    [
      r.monthIndex,
      r.monthKey,
      round2(r.startingCash * rate),
      round2(r.revenue * rate),
      round2(r.cogs * rate),
      round2(r.grossProfit * rate),
      round2(r.payroll * rate),
      round2(r.fixedOpex * rate),
      round2(r.marketingOpex * rate),
      round2(r.oneOffCashImpact * rate),
      round2(r.netCashFlow * rate),
      round2(r.endingCash * rate),
      `"${r.eventLabels.join("; ").replace(/"/g, '""')}"`,
    ].join(",")
  );

  return [`# ${scenario.name} (${currency})`, header, ...body].join("\n");
}
