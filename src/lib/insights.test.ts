import { describe, expect, it } from "vitest";
import { computeProjection } from "@/lib/finance";
import { generateScenarioInsights } from "@/lib/insights";
import { createSeedData } from "@/server/seed";
import type { Scenario } from "@/types/scenario";

function makeScenario(overrides?: Partial<Scenario>): Scenario {
  const base = createSeedData().scenarios[0];
  return {
    ...base,
    ...overrides,
    assumptions: {
      ...base.assumptions,
      ...(overrides?.assumptions ?? {}),
    },
  };
}

describe("generateScenarioInsights", () => {
  it("flags runway risk with a 6-month fundraising buffer when burning to zero", () => {
    const burning = makeScenario({
      assumptions: {
        startingCash: 160_000,
        startingMrr: 10_000,
        monthlyGrowthPct: 2,
        monthlyChurnPct: 2,
        grossMarginPct: 80,
        headcount: 4,
        avgLoadedSalary: 6_000,
        fixedOpex: 6_000,
        marketingPctOfRev: 10,
        startDate: "2027-01",
      },
      events: [],
    });

    const projection = computeProjection(burning, 24);
    const insights = generateScenarioInsights(burning, projection, 24, "USD");
    const runwayInsight = insights.find((i) => i.id === "runway-window");

    expect(runwayInsight).toBeDefined();
    expect(runwayInsight?.severity).toBe("danger");
    expect(runwayInsight?.detail).toContain("Start fundraising by Month");
  });

  it("reports cash-positive status and cash trough when runway exceeds horizon", () => {
    const base = makeScenario();
    const projection = computeProjection(base, 24);
    const insights = generateScenarioInsights(base, projection, 24, "USD");

    const positive = insights.find((i) => i.id === "runway-positive");
    expect(positive).toBeDefined();
    expect(positive?.severity).toBe("positive");
    expect(positive?.detail).toContain("cash trough");
  });

  it("computes positive cash gain for churn reduction lever", () => {
    const base = makeScenario();
    const projection = computeProjection(base, 24);
    const insights = generateScenarioInsights(base, projection, 24, "USD");

    const churnLever = insights.find((i) => i.id === "churn-lever");
    expect(churnLever).toBeDefined();
    expect(churnLever?.action?.patch.assumptions?.monthlyChurnPct).toBe(1.6);
  });

  it("computes hiring deferral savings without mutating original events", () => {
    const base = makeScenario();
    const originalMonth = base.events[0].monthIndex;
    const projection = computeProjection(base, 24);
    const insights = generateScenarioInsights(base, projection, 24, "USD");

    const hireLever = insights.find((i) => i.id === "hire-deferral");
    expect(hireLever).toBeDefined();
    expect(hireLever?.action?.patch.events?.[0].monthIndex).toBe(
      originalMonth + 3
    );
    // Original scenario events remain untouched
    expect(base.events[0].monthIndex).toBe(originalMonth);
  });

  it("detects net MRR contraction when growth <= churn", () => {
    const contracting = makeScenario({
      assumptions: {
        startingCash: 500_000,
        startingMrr: 30_000,
        monthlyGrowthPct: 2.0,
        monthlyChurnPct: 3.5,
        grossMarginPct: 80,
        headcount: 4,
        avgLoadedSalary: 5_000,
        fixedOpex: 5_000,
        marketingPctOfRev: 10,
        startDate: "2027-01",
      },
      events: [],
    });

    const projection = computeProjection(contracting, 24);
    const insights = generateScenarioInsights(contracting, projection, 24, "USD");
    const contraction = insights.find((i) => i.id === "net-contraction");

    expect(contraction).toBeDefined();
    expect(contraction?.severity).toBe("danger");
    expect(contraction?.action?.patch.assumptions?.monthlyGrowthPct).toBe(6.5);
  });
});
