"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { formatCurrency } from "@/lib/finance";
import type {
  Assumptions,
  CurrencyCode,
  Scenario,
  ScenarioEvent,
} from "@/types/scenario";

interface AssumptionsSidebarProps {
  scenario: Scenario;
  currency: CurrencyCode;
  horizonMonths: number;
  onUpdateAssumption: <K extends keyof Assumptions>(
    key: K,
    value: Assumptions[K]
  ) => void;
  onAddEvent: (event: Omit<ScenarioEvent, "id">) => void;
  onRemoveEvent: (eventId: string) => void;
}

interface SliderControlProps {
  label: string;
  testId: string;
  value: number;
  min: number;
  max: number;
  step: number;
  displayValue: string;
  onChange: (value: number) => void;
}

function SliderControl({
  label,
  testId,
  value,
  min,
  max,
  step,
  displayValue,
  onChange,
}: SliderControlProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={testId}
          className="text-xs font-medium text-[var(--ink)]"
        >
          {label}
        </label>
        <span className="font-mono text-xs font-semibold text-[var(--ink)] tabular">
          {displayValue}
        </span>
      </div>
      <input
        id={testId}
        data-testid={testId}
        type="range"
        min={min}
        max={max}
        step={step}
        value={Math.min(max, Math.max(min, value))}
        onChange={(e) => onChange(Number(e.target.value))}
        className="studio-slider"
      />
    </div>
  );
}

export function AssumptionsSidebar({
  scenario,
  currency,
  horizonMonths,
  onUpdateAssumption,
  onAddEvent,
  onRemoveEvent,
}: AssumptionsSidebarProps) {
  const { assumptions, events } = scenario;
  const [showEventForm, setShowEventForm] = useState(false);
  const [evLabel, setEvLabel] = useState("");
  const [evType, setEvType] = useState<ScenarioEvent["type"]>("hire");
  const [evMonth, setEvMonth] = useState(6);
  const [evAmount, setEvAmount] = useState(7000);

  const handleCreateEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!evLabel.trim() || evAmount <= 0) return;
    onAddEvent({
      label: evLabel.trim(),
      type: evType,
      monthIndex: Math.max(1, Math.min(horizonMonths, evMonth)),
      amount: evAmount,
    });
    setEvLabel("");
    setShowEventForm(false);
  };

  return (
    <aside className="flex flex-col gap-4 rounded-lg border border-[var(--border)] bg-[var(--card)] p-4 shadow-[0_1px_2px_rgba(22,20,16,0.04)]">
      <div className="border-b border-[var(--border)] pb-3">
        <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.09em] text-[var(--copper)]">
          Model Assumptions
        </span>
        <h2 className="mt-0.5 font-display text-base font-bold tracking-tight text-[var(--ink)]">
          {scenario.name}
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
          {scenario.description}
        </p>
      </div>

      {/* Capital & Revenue Drivers */}
      <div className="space-y-3.5">
        <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">
          01 · Capital &amp; Revenue
        </p>

        <SliderControl
          label="Starting Cash"
          testId="slider-starting-cash"
          value={assumptions.startingCash}
          min={50_000}
          max={3_000_000}
          step={10_000}
          displayValue={formatCurrency(assumptions.startingCash, currency, true)}
          onChange={(v) => onUpdateAssumption("startingCash", v)}
        />

        <SliderControl
          label="Starting MRR"
          testId="slider-starting-mrr"
          value={assumptions.startingMrr}
          min={2_000}
          max={250_000}
          step={1_000}
          displayValue={formatCurrency(assumptions.startingMrr, currency, true)}
          onChange={(v) => onUpdateAssumption("startingMrr", v)}
        />

        <SliderControl
          label="Monthly Revenue Growth"
          testId="slider-growth"
          value={assumptions.monthlyGrowthPct}
          min={0}
          max={25}
          step={0.5}
          displayValue={`${assumptions.monthlyGrowthPct.toFixed(1)}%`}
          onChange={(v) => onUpdateAssumption("monthlyGrowthPct", v)}
        />

        <SliderControl
          label="Monthly Churn Rate"
          testId="slider-churn"
          value={assumptions.monthlyChurnPct}
          min={0}
          max={12}
          step={0.2}
          displayValue={`${assumptions.monthlyChurnPct.toFixed(1)}%`}
          onChange={(v) => onUpdateAssumption("monthlyChurnPct", v)}
        />

        <SliderControl
          label="Gross Margin"
          testId="slider-gross-margin"
          value={assumptions.grossMarginPct}
          min={30}
          max={95}
          step={1}
          displayValue={`${assumptions.grossMarginPct.toFixed(0)}%`}
          onChange={(v) => onUpdateAssumption("grossMarginPct", v)}
        />
      </div>

      {/* Cost Structure */}
      <div className="space-y-3.5 border-t border-[var(--border)] pt-3.5">
        <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">
          02 · Team &amp; Operating Costs
        </p>

        <SliderControl
          label="Team Headcount"
          testId="slider-headcount"
          value={assumptions.headcount}
          min={1}
          max={40}
          step={1}
          displayValue={`${assumptions.headcount} FTE`}
          onChange={(v) => onUpdateAssumption("headcount", v)}
        />

        <SliderControl
          label="Avg Loaded Salary / mo"
          testId="slider-salary"
          value={assumptions.avgLoadedSalary}
          min={2_000}
          max={16_000}
          step={200}
          displayValue={formatCurrency(
            assumptions.avgLoadedSalary,
            currency,
            true
          )}
          onChange={(v) => onUpdateAssumption("avgLoadedSalary", v)}
        />

        <SliderControl
          label="Fixed Monthly OpEx"
          testId="slider-fixed-opex"
          value={assumptions.fixedOpex}
          min={1_000}
          max={60_000}
          step={500}
          displayValue={formatCurrency(assumptions.fixedOpex, currency, true)}
          onChange={(v) => onUpdateAssumption("fixedOpex", v)}
        />

        <SliderControl
          label="Marketing Spend (% Rev)"
          testId="slider-marketing"
          value={assumptions.marketingPctOfRev}
          min={0}
          max={45}
          step={1}
          displayValue={`${assumptions.marketingPctOfRev.toFixed(0)}%`}
          onChange={(v) => onUpdateAssumption("marketingPctOfRev", v)}
        />
      </div>

      {/* Planned Milestones / Events */}
      <div className="space-y-2.5 border-t border-[var(--border)] pt-3.5">
        <div className="flex items-center justify-between">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">
            03 · Planned Events ({events.length})
          </p>
          <button
            type="button"
            onClick={() => setShowEventForm((v) => !v)}
            className="inline-flex items-center gap-1 rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--ink)] hover:border-[var(--border-strong)]"
          >
            <Plus className="h-3 w-3" />
            Add
          </button>
        </div>

        {showEventForm && (
          <form
            onSubmit={handleCreateEvent}
            className="space-y-2 rounded-md border border-[var(--border)] bg-[var(--surface)] p-2.5"
          >
            <input
              type="text"
              placeholder="e.g. Senior Designer or Bridge Round"
              value={evLabel}
              onChange={(e) => setEvLabel(e.target.value)}
              className="w-full rounded border border-[var(--border)] bg-white px-2 py-1 text-xs outline-none focus:border-[var(--ink)]"
              required
            />
            <div className="grid grid-cols-3 gap-1.5">
              <select
                value={evType}
                onChange={(e) =>
                  setEvType(e.target.value as ScenarioEvent["type"])
                }
                className="rounded border border-[var(--border)] bg-white px-1.5 py-1 font-mono text-[11px]"
              >
                <option value="hire">Hire /mo</option>
                <option value="funding">Funding +</option>
                <option value="expense">One-off -</option>
                <option value="capex">CapEx -</option>
              </select>
              <input
                type="number"
                min={1}
                max={horizonMonths}
                value={evMonth}
                onChange={(e) => setEvMonth(Number(e.target.value))}
                className="rounded border border-[var(--border)] bg-white px-2 py-1 font-mono text-[11px] tabular"
                title="Month number"
              />
              <input
                type="number"
                min={100}
                step={500}
                value={evAmount}
                onChange={(e) => setEvAmount(Number(e.target.value))}
                className="rounded border border-[var(--border)] bg-white px-2 py-1 font-mono text-[11px] tabular"
                title="USD amount"
              />
            </div>
            <div className="flex justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setShowEventForm(false)}
                className="rounded px-2 py-1 font-mono text-[11px] text-[var(--muted)] hover:text-[var(--ink)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded bg-[var(--ink)] px-2.5 py-1 font-mono text-[11px] text-[var(--surface)] hover:bg-[#2c2820]"
              >
                Save Event
              </button>
            </div>
          </form>
        )}

        <ul className="space-y-1.5">
          {events.map((ev) => (
            <li
              key={ev.id}
              className="flex items-center justify-between gap-2 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-[10px] font-semibold text-[var(--muted)]">
                    M{ev.monthIndex}
                  </span>
                  <span className="truncate font-medium text-[var(--ink)]">
                    {ev.label}
                  </span>
                </div>
                <span
                  className={`font-mono text-[11px] tabular ${
                    ev.type === "funding"
                      ? "text-[var(--verdigris)]"
                      : "text-[var(--copper)]"
                  }`}
                >
                  {ev.type === "funding" ? "+" : "-"}
                  {formatCurrency(ev.amount, currency, true)}
                  {ev.type === "hire" ? "/mo" : " one-off"}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onRemoveEvent(ev.id)}
                aria-label={`Remove ${ev.label}`}
                className="rounded p-1 text-[var(--muted)] hover:bg-[#a93718]/10 hover:text-[var(--copper)]"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
          {events.length === 0 && (
            <li className="text-xs text-[var(--muted)]">
              No planned hires or capital events yet.
            </li>
          )}
        </ul>
      </div>
    </aside>
  );
}
