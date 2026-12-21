import { z } from "zod";

export const CurrencyCodeSchema = z.enum(["USD", "EUR", "GEL"]);
export type CurrencyCode = z.infer<typeof CurrencyCodeSchema>;

export const CURRENCY_RATES: Record<
  CurrencyCode,
  { symbol: string; rateFromUsd: number; label: string }
> = {
  USD: { symbol: "$", rateFromUsd: 1, label: "USD ($)" },
  EUR: { symbol: "€", rateFromUsd: 0.92, label: "EUR (€)" },
  GEL: { symbol: "₾", rateFromUsd: 2.75, label: "GEL (₾)" },
};

export const ScenarioEventSchema = z.object({
  id: z.string().min(1),
  monthIndex: z.number().int().min(1).max(60),
  label: z.string().min(1).max(80),
  type: z.enum(["hire", "capex", "funding", "expense"]),
  /**
   * Positive for cash inflows (e.g. funding), negative or positive magnitude interpreted by type:
   * - funding: cash inflow in monthIndex
   * - capex / expense: one-off cash outflow in monthIndex
   * - hire: recurring monthly payroll increase starting at monthIndex
   */
  amount: z.number().finite().min(0).max(100_000_000),
});

export type ScenarioEvent = z.infer<typeof ScenarioEventSchema>;

export const MonthOverrideSchema = z.object({
  revenue: z.number().finite().min(0).max(100_000_000).optional(),
  payroll: z.number().finite().min(0).max(100_000_000).optional(),
  fixedOpex: z.number().finite().min(0).max(100_000_000).optional(),
});

export type MonthOverride = z.infer<typeof MonthOverrideSchema>;

export const AssumptionsSchema = z.object({
  startingCash: z.number().finite().min(0).max(500_000_000),
  startingMrr: z.number().finite().min(0).max(50_000_000),
  monthlyGrowthPct: z.number().finite().min(-50).max(100),
  monthlyChurnPct: z.number().finite().min(0).max(50),
  grossMarginPct: z.number().finite().min(5).max(100),
  headcount: z.number().int().min(0).max(500),
  avgLoadedSalary: z.number().finite().min(0).max(100_000),
  fixedOpex: z.number().finite().min(0).max(50_000_000),
  marketingPctOfRev: z.number().finite().min(0).max(100),
  startDate: z.string().regex(/^\d{4}-\d{2}$/),
});

export type Assumptions = z.infer<typeof AssumptionsSchema>;

export const ScenarioSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(80),
  tag: z.enum(["base", "upside", "downside", "custom"]),
  description: z.string().max(240),
  assumptions: AssumptionsSchema,
  events: z.array(ScenarioEventSchema),
  overrides: z.record(z.string(), MonthOverrideSchema),
  updatedAt: z.string(),
  version: z.number().int().min(1),
});

export type Scenario = z.infer<typeof ScenarioSchema>;

export const CreateScenarioInputSchema = z.object({
  name: z.string().trim().min(1).max(80),
  tag: z.enum(["base", "upside", "downside", "custom"]).default("custom"),
  description: z.string().trim().max(240).default(""),
  assumptions: AssumptionsSchema,
  events: z.array(ScenarioEventSchema).default([]),
  overrides: z.record(z.string(), MonthOverrideSchema).default({}),
});

export type CreateScenarioInput = z.infer<typeof CreateScenarioInputSchema>;

export const UpdateScenarioInputSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  tag: z.enum(["base", "upside", "downside", "custom"]).optional(),
  description: z.string().trim().max(240).optional(),
  assumptions: AssumptionsSchema.partial().optional(),
  events: z.array(ScenarioEventSchema).optional(),
  overrides: z.record(z.string(), MonthOverrideSchema).optional(),
});

export type UpdateScenarioInput = z.infer<typeof UpdateScenarioInputSchema>;

export const CommentSchema = z.object({
  id: z.string().min(1),
  scenarioId: z.string().min(1),
  author: z.string().trim().min(1).max(40),
  metricTag: z.string().trim().max(40).optional(),
  body: z.string().trim().min(1).max(500),
  createdAt: z.string(),
});

export type ScenarioComment = z.infer<typeof CommentSchema>;

export const CreateCommentInputSchema = z.object({
  author: z.string().trim().min(1).max(40),
  metricTag: z.string().trim().max(40).optional(),
  body: z.string().trim().min(1).max(500),
});

export type CreateCommentInput = z.infer<typeof CreateCommentInputSchema>;

export interface MonthProjection {
  monthIndex: number; // 1-based
  monthKey: string; // YYYY-MM
  label: string; // e.g. "Jan 27"
  startingCash: number;
  newMrr: number;
  churnedMrr: number;
  revenue: number;
  cogs: number;
  grossProfit: number;
  grossMarginPct: number;
  payroll: number;
  fixedOpex: number;
  marketingOpex: number;
  oneOffCashImpact: number;
  totalOpex: number;
  netCashFlow: number;
  endingCash: number;
  cumulativeRevenue: number;
  isOverridden: {
    revenue: boolean;
    payroll: boolean;
    fixedOpex: boolean;
  };
  eventLabels: string[];
}

export interface ScenarioSummary {
  runwayMonths: number | null; // null => Cash-flow positive throughout horizon
  cashZeroMonthLabel: string | null;
  breakEvenMonth: number | null; // 1-based month when netCashFlow >= 0
  breakEvenMonthLabel: string | null;
  endingCash: number;
  endingArr: number;
  totalRevenue: number;
  peakMonthlyBurn: number;
  avgMonthlyBurn: number;
  endingGrossMarginPct: number;
  burnMultiple: number | null;
  overrideCount: number;
}

export interface ProjectionResult {
  rows: MonthProjection[];
  summary: ScenarioSummary;
}

export interface SensitivityCell {
  growthPct: number;
  churnPct: number;
  runwayMonths: number | null;
  endingCash: number;
}

export type RealtimeEvent =
  | { type: "connected"; clientId: string; activeViewers: number }
  | { type: "scenario:updated"; scenario: Scenario }
  | { type: "scenario:created"; scenario: Scenario }
  | { type: "scenario:deleted"; scenarioId: string }
  | { type: "comment:created"; comment: ScenarioComment }
  | { type: "presence:updated"; activeViewers: number };
