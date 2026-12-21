import type { Scenario, ScenarioComment } from "@/types/scenario";

export function createSeedData(): {
  scenarios: Scenario[];
  comments: ScenarioComment[];
} {
  const now = new Date().toISOString();

  const scenarios: Scenario[] = [
    {
      id: "base-case",
      name: "Base Case — Seed Plan",
      tag: "base",
      description:
        "Disciplined B2B SaaS trajectory: steady 9% MoM growth, 2.4% churn, two planned engineering hires in Q2/Q4.",
      assumptions: {
        startingCash: 780_000,
        startingMrr: 28_000,
        monthlyGrowthPct: 9.5,
        monthlyChurnPct: 2.4,
        grossMarginPct: 82,
        headcount: 7,
        avgLoadedSalary: 6_200,
        fixedOpex: 9_500,
        marketingPctOfRev: 14,
        startDate: "2027-01",
      },
      events: [
        {
          id: "ev-base-1",
          monthIndex: 4,
          label: "Senior Backend Engineer",
          type: "hire",
          amount: 7_500,
        },
        {
          id: "ev-base-2",
          monthIndex: 9,
          label: "Enterprise SOC2 Audit",
          type: "expense",
          amount: 24_000,
        },
        {
          id: "ev-base-3",
          monthIndex: 11,
          label: "Account Executive",
          type: "hire",
          amount: 6_800,
        },
      ],
      overrides: {},
      updatedAt: now,
      version: 1,
    },
    {
      id: "upside-expansion",
      name: "Aggressive Expansion",
      tag: "upside",
      description:
        "Higher paid-acquisition velocity (14% MoM growth) paired with an early bridge tranche and faster GTM hiring.",
      assumptions: {
        startingCash: 780_000,
        startingMrr: 28_000,
        monthlyGrowthPct: 14.0,
        monthlyChurnPct: 2.8,
        grossMarginPct: 81,
        headcount: 8,
        avgLoadedSalary: 6_400,
        fixedOpex: 11_800,
        marketingPctOfRev: 22,
        startDate: "2027-01",
      },
      events: [
        {
          id: "ev-up-1",
          monthIndex: 3,
          label: "2x Product Engineers",
          type: "hire",
          amount: 14_000,
        },
        {
          id: "ev-up-2",
          monthIndex: 7,
          label: "Bridge Note Close",
          type: "funding",
          amount: 450_000,
        },
        {
          id: "ev-up-3",
          monthIndex: 10,
          label: "Growth Marketing Lead",
          type: "hire",
          amount: 7_200,
        },
      ],
      overrides: {},
      updatedAt: now,
      version: 1,
    },
    {
      id: "downside-defense",
      name: "Conservative / Downside",
      tag: "downside",
      description:
        "Slower enterprise sales cycle (5.5% MoM growth, 3.6% churn) with hiring freeze to protect 24+ months of runway.",
      assumptions: {
        startingCash: 780_000,
        startingMrr: 28_000,
        monthlyGrowthPct: 5.5,
        monthlyChurnPct: 3.6,
        grossMarginPct: 79,
        headcount: 6,
        avgLoadedSalary: 5_900,
        fixedOpex: 7_800,
        marketingPctOfRev: 10,
        startDate: "2027-01",
      },
      events: [
        {
          id: "ev-down-1",
          monthIndex: 6,
          label: "Annual Infra Reserve",
          type: "capex",
          amount: 12_000,
        },
      ],
      overrides: {},
      updatedAt: now,
      version: 1,
    },
  ];

  const comments: ScenarioComment[] = [
    {
      id: "cmt-1",
      scenarioId: "base-case",
      author: "Saba B.",
      metricTag: "Payroll",
      body: "Loaded salary assumes 18% employer tax + benefits overhead on top of base comp.",
      createdAt: now,
    },
    {
      id: "cmt-2",
      scenarioId: "base-case",
      author: "Nino K.",
      metricTag: "Monthly Churn",
      body: "Keeping churn under 2.5% moves break-even forward by 3 months — watch Q2 cohort renewals.",
      createdAt: now,
    },
    {
      id: "cmt-3",
      scenarioId: "upside-expansion",
      author: "Saba B.",
      metricTag: "Bridge Note",
      body: "If the $450k bridge closes in Month 7 instead of Month 9, cash floor stays comfortably above $500k.",
      createdAt: now,
    },
  ];

  return { scenarios, comments };
}
