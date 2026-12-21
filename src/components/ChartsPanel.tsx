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
import type {
  CurrencyCode,
  MonthProjection,
  Scenario,
} from "@/types/scenario";

interface ChartsPanelProps {
  scenario: Scenario;
  rows: MonthProjection[];
  compareScenario?: Scenario | null;
  compareRows?: MonthProjection[] | null;
  currency: CurrencyCode;
}

export function ChartsPanel({
  scenario,
  rows,
  compareScenario,
  compareRows,
  currency,
}: ChartsPanelProps) {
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
    if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(1)}M`;
    if (abs >= 1_000) return `${sign}${Math.round(abs / 1_000)}k`;
    return `${val}`;
  };

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      {/* Cash Trajectory Chart */}
      <div className="rounded-lg border border-[var(--border)] bg-[var(--card)] p-4 shadow-[0_1px_2px_rgba(22,20,16,0.04)]">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-bold tracking-tight text-[var(--ink)]">
              Cash Balance &amp; Runway Trajectory
            </h3>
            <p className="text-xs text-[var(--muted)]">
              Ending cash balance ({currency}) with zero-cash runway floor
            </p>
          </div>
          <div className="flex items-center gap-3 font-mono text-[11px] text-[var(--muted)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#1c6b5e]" />
              {scenario.name}
            </span>
            {compareScenario && (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#a93718]" />
                {compareScenario.name}
              </span>
            )}
          </div>
        </div>

        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={cashChartData}
              margin={{ top: 8, right: 10, left: 2, bottom: 0 }}
            >
              <defs>
                <linearGradient id="cashFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#1c6b5e" stopOpacity={0.22} />
                  <stop offset="95%" stopColor="#1c6b5e" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="rgba(22,20,16,0.08)"
                vertical={false}
              />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: "#625b50" }}
                tickLine={false}
                axisLine={{ stroke: "rgba(22,20,16,0.12)" }}
                minTickGap={22}
              />
              <YAxis
                tickFormatter={formatAxis}
                tick={{ fontSize: 11, fill: "#625b50" }}
                tickLine={false}
                axisLine={false}
                width={52}
              />
              <ReferenceLine
                y={0}
                stroke="#a93718"
                strokeDasharray="4 4"
                strokeWidth={1.25}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#fcfaf5",
                  border: "1px solid rgba(22,20,16,0.16)",
                  borderRadius: "6px",
                  fontSize: "12px",
                  fontFamily: "var(--font-plex-mono)",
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
                stroke="#1c6b5e"
                strokeWidth={2.2}
                fill="url(#cashFill)"
                isAnimationActive={false}
              />
              {compareScenario && (
                <Area
                  type="monotone"
                  dataKey="compareCash"
                  stroke="#a93718"
                  strokeWidth={1.75}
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
      <div className="rounded-lg border border-[var(--border)] bg-[var(--card)] p-4 shadow-[0_1px_2px_rgba(22,20,16,0.04)]">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-bold tracking-tight text-[var(--ink)]">
              Revenue, Total Costs &amp; Net Cash Flow
            </h3>
            <p className="text-xs text-[var(--muted)]">
              Monthly operating P&amp;L dynamics ({currency})
            </p>
          </div>
          <div className="flex items-center gap-3 font-mono text-[11px] text-[var(--muted)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm bg-[#1c6b5e]/75" />
              Revenue
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm bg-[#161410]/25" />
              Costs
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#a93718]" />
              Net Flow
            </span>
          </div>
        </div>

        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={flowChartData}
              margin={{ top: 8, right: 10, left: 2, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="rgba(22,20,16,0.08)"
                vertical={false}
              />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: "#625b50" }}
                tickLine={false}
                axisLine={{ stroke: "rgba(22,20,16,0.12)" }}
                minTickGap={22}
              />
              <YAxis
                tickFormatter={formatAxis}
                tick={{ fontSize: 11, fill: "#625b50" }}
                tickLine={false}
                axisLine={false}
                width={52}
              />
              <ReferenceLine y={0} stroke="rgba(22,20,16,0.28)" />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#fcfaf5",
                  border: "1px solid rgba(22,20,16,0.16)",
                  borderRadius: "6px",
                  fontSize: "12px",
                  fontFamily: "var(--font-plex-mono)",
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
                fill="#1c6b5e"
                fillOpacity={0.78}
                radius={[2, 2, 0, 0]}
                isAnimationActive={false}
              />
              <Bar
                dataKey="totalCosts"
                fill="#161410"
                fillOpacity={0.22}
                radius={[2, 2, 0, 0]}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="netCashFlow"
                stroke="#a93718"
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
