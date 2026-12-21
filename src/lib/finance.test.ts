import { describe, expect, it } from "vitest";
import {
  computeProjection,
  computeSensitivityMatrix,
  exportProjectionToCsv,
  formatCurrency,
  formatRunway,
} from "@/lib/finance";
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

describe("computeProjection", () => {
  it("maintains strict month-to-month cash chaining invariants", () => {
    const scenario = makeScenario();
    const { rows } = computeProjection(scenario, 24);

    expect(rows).toHaveLength(24);
    expect(rows[0].startingCash).toBe(scenario.assumptions.startingCash);

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      expect(r.endingCash).toBeCloseTo(r.startingCash + r.netCashFlow, 1);
      if (i > 0) {
        expect(r.startingCash).toBeCloseTo(rows[i - 1].endingCash, 1);
      }
    }
  });

  it("returns null runway and month-1 break-even when profitable from start", () => {
    const profitable = makeScenario({
      assumptions: {
        startingCash: 500_000,
        startingMrr: 120_000,
        monthlyGrowthPct: 5,
        monthlyChurnPct: 1,
        grossMarginPct: 85,
        headcount: 4,
        avgLoadedSalary: 5_000,
        fixedOpex: 5_000,
        marketingPctOfRev: 10,
        startDate: "2027-01",
      },
      events: [],
    });

    const { summary } = computeProjection(profitable, 24);
    expect(summary.runwayMonths).toBeNull();
    expect(summary.breakEvenMonth).toBe(1);
    expect(summary.peakMonthlyBurn).toBe(0);
    expect(summary.endingCash).toBeGreaterThan(500_000);
  });

  it("interpolates fractional runway accurately when burning to zero", () => {
    const burning = makeScenario({
      assumptions: {
        startingCash: 50_000,
        startingMrr: 0,
        monthlyGrowthPct: 0,
        monthlyChurnPct: 0,
        grossMarginPct: 80,
        headcount: 2,
        avgLoadedSalary: 10_000,
        fixedOpex: 0,
        marketingPctOfRev: 0,
        startDate: "2027-01",
      },
      events: [],
    });

    // Burning $20k/mo from $50k => exactly 2.5 months runway
    const { summary, rows } = computeProjection(burning, 12);
    expect(summary.runwayMonths).toBe(2.5);
    expect(summary.cashZeroMonthLabel).toBe(rows[2].label);
  });

  it("applies recurring hires starting in event month and funding as one-off inflow", () => {
    const scenario = makeScenario({
      events: [
        {
          id: "h1",
          monthIndex: 3,
          label: "New Engineer",
          type: "hire",
          amount: 10_000,
        },
        {
          id: "f1",
          monthIndex: 5,
          label: "Seed Extension",
          type: "funding",
          amount: 200_000,
        },
      ],
    });

    const { rows } = computeProjection(scenario, 12);
    const basePayroll =
      scenario.assumptions.headcount * scenario.assumptions.avgLoadedSalary;

    expect(rows[1].payroll).toBe(basePayroll); // Month 2: before hire
    expect(rows[2].payroll).toBe(basePayroll + 10_000); // Month 3: hire starts
    expect(rows[3].payroll).toBe(basePayroll + 10_000); // Month 4: persists
    expect(rows[4].oneOffCashImpact).toBe(200_000); // Month 5: funding
    expect(rows[5].oneOffCashImpact).toBe(0); // Month 6: one-off gone
  });

  it("honors monthly overrides and cascades revenue overrides into subsequent MRR", () => {
    const scenario = makeScenario({
      events: [],
      overrides: {
        "2": { revenue: 100_000, payroll: 20_000, fixedOpex: 3_000 },
      },
    });

    const { rows, summary } = computeProjection(scenario, 6);
    expect(rows[1].revenue).toBe(100_000);
    expect(rows[1].payroll).toBe(20_000);
    expect(rows[1].fixedOpex).toBe(3_000);
    expect(rows[1].isOverridden).toEqual({
      revenue: true,
      payroll: true,
      fixedOpex: true,
    });
    // Month 3 revenue grows from overridden Month 2 MRR (100k)
    expect(rows[2].revenue).toBeGreaterThan(100_000);
    expect(summary.overrideCount).toBe(3);
  });
});

describe("computeSensitivityMatrix", () => {
  it("builds a 5x5 matrix centered on current growth and churn assumptions", () => {
    const scenario = makeScenario();
    const matrix = computeSensitivityMatrix(scenario, 24);

    expect(matrix.growthSteps).toHaveLength(5);
    expect(matrix.churnSteps).toHaveLength(5);
    expect(matrix.cells).toHaveLength(5);
    expect(matrix.cells[2][2].growthPct).toBe(
      scenario.assumptions.monthlyGrowthPct
    );
    expect(matrix.cells[2][2].churnPct).toBe(
      scenario.assumptions.monthlyChurnPct
    );
    // Higher growth & lower churn should yield equal or higher ending cash than lower growth & higher churn
    expect(matrix.cells[4][0].endingCash).toBeGreaterThan(
      matrix.cells[0][4].endingCash
    );
  });

  it("never produces duplicate steps when churn or growth is near zero", () => {
    const lowChurn = makeScenario({
      assumptions: {
        ...createSeedData().scenarios[0].assumptions,
        monthlyChurnPct: 0.4,
        monthlyGrowthPct: 0.5,
      },
    });
    const matrix = computeSensitivityMatrix(lowChurn, 24);
    expect(new Set(matrix.churnSteps).size).toBe(5);
    expect(new Set(matrix.growthSteps).size).toBe(5);
    expect(matrix.churnSteps[matrix.activeChurnIdx]).toBe(0.4);
    expect(matrix.growthSteps[matrix.activeGrowthIdx]).toBe(0.5);
  });
});

describe("formatting and CSV export", () => {
  it("formats compact currencies and runway labels cleanly", () => {
    expect(formatCurrency(1_250_000, "USD", true)).toBe("$1.25M");
    expect(formatCurrency(-45_000, "USD", true)).toBe("-$45.0k");
    expect(formatCurrency(1000, "GEL")).toBe("₾2,750");
    expect(formatRunway(null, 24)).toBe("24+ mo");
    expect(formatRunway(14.25, 24)).toBe("14.3 mo");
  });

  it("exports valid CSV with scenario title, header, and all rows", () => {
    const scenario = makeScenario();
    const { rows } = computeProjection(scenario, 12);
    const csv = exportProjectionToCsv(scenario, rows, "USD");
    const lines = csv.split("\n");
    expect(lines[0]).toContain(scenario.name);
    expect(lines[1]).toContain("Ending Cash (USD)");
    expect(lines).toHaveLength(14);
  });
});
