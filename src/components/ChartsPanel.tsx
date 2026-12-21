"use client";

import { useMemo } from "react";
import {
  Area,
  AreaChart,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { convertFromUsd, formatCurrency } from "@/lib/finance";
import {
  CURRENCY_RATES,
  type CurrencyCode,
  type MonthProjection,
  type Scenario,
  type ScenarioSummary,
} from "@/types/scenario";

interface ChartsPanelProps {
  scenario: Scenario;
  rows: MonthProjection[];
  summary?: ScenarioSummary;
  compareScenario?: Scenario | null;
  compareRows?: MonthProjection[] | null;
  currency: CurrencyCode;
}

interface ChartMilestone {
  xLabel: string;
  label: string;
  color: string;
  dashed: boolean;
}

export function ChartsPanel({
  scenario,
  rows,
  summary,
  compareScenario,
  compareRows,
  currency,
}: ChartsPanelProps) {
  const symbol = CURRENCY_RATES[currency].symbol;

  const milestones = useMemo<ChartMilestone[]>(() => {
    const validLabels = new Set(rows.map((r) => r.label));
    const seenX = new Set<string>();
    const list: ChartMilestone[] = [];

    // 1. Funding events first
    for (const ev of scenario.events) {
      if (ev.type !== "funding") continue;
      const row = rows[ev.monthIndex - 1];
      if (!row || !validLabels.has(row.label) || seenX.has(row.label)) continue;
      seenX.add(row.label);
      list.push({
        xLabel: row.label,
        label: ev.label.slice(0, 14),
        color: "#0d6e63",
        dashed: false,
      });
    }

    // 2. Operating break-even
    if (
      summary?.breakEvenMonthLabel &&
      validLabels.has(summary.breakEvenMonthLabel) &&
      !seenX.has(summary.breakEvenMonthLabel)
    ) {
      seenX.add(summary.breakEvenMonthLabel);
      list.push({
        xLabel: summary.breakEvenMonthLabel,
        label: "Break-even",
        color: "#0d6e63",
        dashed: true,
      });
    }

    // 3. Up to 2 other planned events
    let otherCount = 0;
    for (const ev of scenario.events) {
      if (ev.type === "funding" || otherCount >= 2) continue;
      const row = rows[ev.monthIndex - 1];
      if (!row || !validLabels.has(row.label) || seenX.has(row.label)) continue;
      seenX.add(row.label);
      otherCount += 1;
      list.push({
        xLabel: row.label,
        label: ev.label.slice(0, 14),
        color: "#5f5e58",
        dashed: true,
      });
    }

    return list.slice(0, 4);
  }, [rows, scenario.events, summary?.breakEvenMonthLabel]);

  const cashChartData = useMemo(() => {
    return rows.map((row, idx) => {
      const comp = compareRows?.[idx];
      return {
        label: row.label,
        cash: Math.round(convertFromUsd(row.endingCash, currency)),
        compareCash: comp
          ? Math.round(convertFromUsd(comp.endingCash, currency))
          : undefined,
        rawCashUsd: row.endingCash,
        rawCompareUsd: comp?.endingCash,
      };
    });
  }, [rows, compareRows, currency]);

  const flowChartData = useMemo(() => {
    return rows.map((row) => ({
      label: row.label,
      revenue: Math.round(convertFromUsd(row.revenue, currency)),
      totalCosts: Math.round(
        convertFromUsd(row.cogs + row.totalOpex, currency)
      ),
      netCashFlow: Math.round(convertFromUsd(row.netCashFlow, currency)),
      rawRevUsd: row.revenue,
      rawCostsUsd: row.cogs + row.totalOpex,
      rawNetUsd: row.netCashFlow,
    }));
  }, [rows, currency]);

  const formatAxis = (val: number) => {
    const abs = Math.abs(val);
    const sign = val < 0 ? "-" : "";
    if (abs >= 1_000_000) return `${sign}${symbol}${(abs / 1_000_000).toFixed(1)}M`;
    if (abs >= 1_000) return `${sign}${symbol}${Math.round(abs / 1_000)}k`;
    return `${sign}${symbol}${val}`;
  };

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      {/* Cash Trajectory Chart */}
      <div className="rounded-[4px] border border-[var(--border)] bg-[var(--card)] p-4">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-medium tracking-[-0.01em] text-[var(--ink)]">
              Cash Balance &amp; Runway Trajectory
            </h3>
            <p className="text-xs text-[var(--muted)]">
              Ending cash balance ({currency}) against zero-cash floor
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-[var(--muted)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#0d6e63]" />
              {scenario.name}
            </span>
            {compareScenario && (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#b83a1b]" />
                {compareScenario.name}
              </span>
            )}
          </div>
        </div>

        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={cashChartData}
              margin={{ top: 8, right: 10, left: 4, bottom: 0 }}
            >
              <defs>
                <linearGradient id="cashFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#0d6e63" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="#0d6e63" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#e4e1d8"
                vertical={false}
              />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: "#5f5e58" }}
                tickLine={false}
                axisLine={{ stroke: "#e4e1d8" }}
                minTickGap={22}
              />
              <YAxis
                tickFormatter={formatAxis}
                tick={{ fontSize: 11, fill: "#5f5e58" }}
                tickLine={false}
                axisLine={false}
                width={62}
              />
              <ReferenceLine
                y={0}
                stroke="#b83a1b"
                strokeDasharray="4 4"
                strokeWidth={1.25}
              />
              {milestones.map((m) => (
                <ReferenceLine
                  key={m.xLabel}
                  x={m.xLabel}
                  stroke={m.color}
                  strokeDasharray={m.dashed ? "3 3" : undefined}
                  strokeWidth={1.2}
                  label={{
                    value: m.label,
                    position: "insideTopRight",
                    fill: m.color,
                    fontSize: 10,
                    fontFamily: "var(--font-mono)",
                  }}
                />
              ))}
              <Tooltip
                contentStyle={{
                  backgroundColor: "#ffffff",
                  border: "1px solid #c9c4b8",
                  borderRadius: "4px",
                  fontSize: "12px",
                  fontFamily: "var(--font-mono)",
                }}
                formatter={(_value, name, item) => {
                  const payload = item?.payload as {
                    rawCashUsd?: number;
                    rawCompareUsd?: number;
                  };
                  if (name === "cash" && payload?.rawCashUsd !== undefined) {
                    return [
                      formatCurrency(payload.rawCashUsd, currency),
                      scenario.name,
                    ];
                  }
                  if (
                    name === "compareCash" &&
                    payload?.rawCompareUsd !== undefined
                  ) {
                    return [
                      formatCurrency(payload.rawCompareUsd, currency),
                      compareScenario?.name ?? "Comparison",
                    ];
                  }
                  return [String(_value), String(name)];
                }}
              />
              <Area
                type="monotone"
                dataKey="cash"
                baseValue={0}
                stroke="#0d6e63"
                strokeWidth={2}
                fill="url(#cashFill)"
                isAnimationActive={false}
              />
              {compareScenario && (
                <Area
                  type="monotone"
                  dataKey="compareCash"
                  stroke="#b83a1b"
                  strokeWidth={1.6}
                  strokeDasharray="5 4"
                  fill="none"
                  isAnimationActive={false}
                />
              )}
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Revenue vs Costs & Net Cash Flow */}
      <div className="rounded-[4px] border border-[var(--border)] bg-[var(--card)] p-4">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-medium tracking-[-0.01em] text-[var(--ink)]">
              Revenue, Total Costs &amp; Net Cash Flow
            </h3>
            <p className="text-xs text-[var(--muted)]">
              Monthly operating P&amp;L dynamics ({currency})
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-[var(--muted)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-[2px] bg-[#0d6e63]/80" />
              Revenue
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-[2px] bg-[#141413]/25" />
              Costs
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#b83a1b]" />
              Net Flow
            </span>
          </div>
        </div>

        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={flowChartData}
              margin={{ top: 8, right: 10, left: 4, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#e4e1d8"
                vertical={false}
              />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: "#5f5e58" }}
                tickLine={false}
                axisLine={{ stroke: "#e4e1d8" }}
                minTickGap={22}
              />
              <YAxis
                tickFormatter={formatAxis}
                tick={{ fontSize: 11, fill: "#5f5e58" }}
                tickLine={false}
                axisLine={false}
                width={62}
              />
              <ReferenceLine y={0} stroke="#c9c4b8" />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#ffffff",
                  border: "1px solid #c9c4b8",
                  borderRadius: "4px",
                  fontSize: "12px",
                  fontFamily: "var(--font-mono)",
                }}
                formatter={(_value, name, item) => {
                  const p = item?.payload as {
                    rawRevUsd?: number;
                    rawCostsUsd?: number;
                    rawNetUsd?: number;
                  };
                  if (name === "revenue" && p?.rawRevUsd !== undefined) {
                    return [formatCurrency(p.rawRevUsd, currency), "Revenue"];
                  }
                  if (name === "totalCosts" && p?.rawCostsUsd !== undefined) {
                    return [
                      formatCurrency(p.rawCostsUsd, currency),
                      "COGS + OpEx",
                    ];
                  }
                  if (name === "netCashFlow" && p?.rawNetUsd !== undefined) {
                    return [
                      formatCurrency(p.rawNetUsd, currency),
                      "Net Cash Flow",
                    ];
                  }
                  return [String(_value), String(name)];
                }}
              />
              <Bar
                dataKey="revenue"
                fill="#0d6e63"
                fillOpacity={0.78}
                radius={[2, 2, 0, 0]}
                isAnimationActive={false}
              />
              <Bar
                dataKey="totalCosts"
                fill="#141413"
                fillOpacity={0.2}
                radius={[2, 2, 0, 0]}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="netCashFlow"
                stroke="#b83a1b"
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
