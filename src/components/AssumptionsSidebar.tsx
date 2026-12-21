"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Pencil, Plus, Trash2 } from "lucide-react";
import {
  convertFromUsd,
  convertToUsd,
  formatCurrency,
} from "@/lib/finance";
import {
  parseFinancialNumber,
  sanitizeNumericDraft,
} from "@/lib/numberInput";
import {
  CURRENCY_RATES,
  type Assumptions,
  type CurrencyCode,
  type Scenario,
  type ScenarioEvent,
} from "@/types/scenario";

interface AssumptionsSidebarProps {
  scenario: Scenario;
  currency: CurrencyCode;
  horizonMonths: number;
  onUpdateAssumption: <K extends keyof Assumptions>(
    key: K,
    value: Assumptions[K]
  ) => void;
  onRenameScenario: (name: string) => void;
  onAddEvent: (event: Omit<ScenarioEvent, "id">) => void;
  onRemoveEvent: (eventId: string) => void;
}

interface AssumptionFieldProps {
  label: string;
  testId: string;
  value: number; // Always in canonical units (USD for currency, % for rate, int for count)
  kind: "currency" | "percent" | "integer";
  currency: CurrencyCode;
  sliderMin: number; // Canonical units
  sliderMax: number; // Canonical units
  sliderStep: number; // Canonical units
  hardMin: number; // Canonical units
  hardMax: number; // Canonical units
  onChange: (canonicalValue: number) => void;
}

function formatInputValue(
  canonical: number,
  kind: "currency" | "percent" | "integer",
  currency: CurrencyCode
): string {
  if (kind === "currency") {
    return Math.round(convertFromUsd(canonical, currency)).toLocaleString(
      "en-US"
    );
  }
  if (kind === "percent") {
    return Number.isInteger(canonical)
      ? String(canonical)
      : canonical.toFixed(1);
  }
  return String(Math.round(canonical));
}

function AssumptionField({
  label,
  testId,
  value,
  kind,
  currency,
  sliderMin,
  sliderMax,
  sliderStep,
  hardMin,
  hardMax,
  onChange,
}: AssumptionFieldProps) {
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState("");
  const cancelledRef = useRef(false);

  const symbol = CURRENCY_RATES[currency].symbol;
  const allowNegative = hardMin < 0;
  const allowDecimal = kind === "percent";

  const displayText = focused
    ? draft
    : formatInputValue(value, kind, currency);

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    cancelledRef.current = false;
    const initial =
      kind === "currency"
        ? String(Math.round(convertFromUsd(value, currency)))
        : kind === "percent"
          ? String(Math.round(value * 10) / 10)
          : String(Math.round(value));
    setDraft(initial);
    setFocused(true);
    requestAnimationFrame(() => e.target.select());
  };

  const commitDraft = () => {
    if (cancelledRef.current) {
      cancelledRef.current = false;
      setFocused(false);
      return;
    }
    setFocused(false);

    const parsed = parseFinancialNumber(draft, {
      allowNegative,
      allowDecimal,
    });
    if (parsed === null) return;

    let canonical =
      kind === "currency"
        ? Math.round(convertToUsd(parsed, currency))
        : kind === "integer"
          ? Math.round(parsed)
          : Math.round(parsed * 10) / 10;

    canonical = Math.max(hardMin, Math.min(hardMax, canonical));
    if (canonical !== value) {
      onChange(canonical);
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={`${testId}-input`}
          className="text-xs font-medium text-[var(--ink)]"
        >
          {label}
        </label>

        <div className="relative flex items-center">
          {kind === "currency" && (
            <span className="pointer-events-none absolute left-2 font-mono text-[11px] text-[var(--muted)]">
              {symbol}
            </span>
          )}
          <input
            id={`${testId}-input`}
            data-testid={`${testId}-input`}
            type="text"
            inputMode={allowDecimal ? "decimal" : "numeric"}
            value={displayText}
            onFocus={handleFocus}
            onBlur={commitDraft}
            onChange={(e) =>
              setDraft(
                sanitizeNumericDraft(e.target.value, {
                  allowNegative,
                  allowDecimal,
                })
              )
            }
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                e.currentTarget.blur();
              } else if (e.key === "Escape") {
                e.preventDefault();
                cancelledRef.current = true;
                e.currentTarget.blur();
              }
            }}
            className={`w-[104px] rounded-[3px] border border-[var(--border)] bg-[var(--surface)] py-0.5 font-mono text-xs font-medium text-right text-[var(--ink)] tabular outline-none transition focus:border-[var(--ink)] focus:bg-white ${
              kind === "currency"
                ? "pl-5 pr-2"
                : kind === "percent"
                  ? "pl-2 pr-5"
                  : "pl-2 pr-8"
            }`}
          />
          {kind === "percent" && (
            <span className="pointer-events-none absolute right-2 font-mono text-[11px] text-[var(--muted)]">
              %
            </span>
          )}
          {kind === "integer" && (
            <span className="pointer-events-none absolute right-2 font-mono text-[10px] text-[var(--muted)]">
              FTE
            </span>
          )}
        </div>
      </div>

      <input
        data-testid={testId}
        aria-label={`${label} slider`}
        type="range"
        min={sliderMin}
        max={sliderMax}
        step={sliderStep}
        value={Math.min(sliderMax, Math.max(sliderMin, value))}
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
  onRenameScenario,
  onAddEvent,
  onRemoveEvent,
}: AssumptionsSidebarProps) {
  const { assumptions, events } = scenario;
  const symbol = CURRENCY_RATES[currency].symbol;

  const [renaming, setRenaming] = useState(false);
  const [nameDraft, setNameDraft] = useState(scenario.name);

  const [showEventForm, setShowEventForm] = useState(false);
  const [evLabel, setEvLabel] = useState("");
  const [evType, setEvType] = useState<ScenarioEvent["type"]>("hire");
  const [evMonthDraft, setEvMonthDraft] = useState("6");
  const [evAmountDraft, setEvAmountDraft] = useState("7000");
  const [evError, setEvError] = useState<string | null>(null);

  useEffect(() => {
    setNameDraft(scenario.name);
    setRenaming(false);
  }, [scenario.id, scenario.name]);

  const handleRenameSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nameDraft.trim();
    if (trimmed && trimmed !== scenario.name) {
      onRenameScenario(trimmed);
    }
    setRenaming(false);
  };

  const handleCreateEvent = (e: React.FormEvent) => {
    e.preventDefault();
    const label = evLabel.trim();
    const month = parseFinancialNumber(evMonthDraft, {
      allowNegative: false,
      allowDecimal: false,
      min: 1,
      max: horizonMonths,
    });
    const displayAmount = parseFinancialNumber(evAmountDraft, {
      allowNegative: false,
      allowDecimal: false,
      min: 1,
    });

    if (!label) {
      setEvError("Enter a short event name.");
      return;
    }
    if (month === null) {
      setEvError(`Month must be between 1 and ${horizonMonths}.`);
      return;
    }
    if (displayAmount === null || displayAmount <= 0) {
      setEvError("Amount must be greater than 0.");
      return;
    }

    const usdAmount = Math.round(convertToUsd(displayAmount, currency));
    onAddEvent({
      label,
      type: evType,
      monthIndex: Math.round(month),
      amount: Math.max(1, usdAmount),
    });

    setEvLabel("");
    setEvMonthDraft("6");
    setEvAmountDraft(String(Math.round(convertFromUsd(7000, currency))));
    setEvError(null);
    setShowEventForm(false);
  };

  return (
    <aside className="flex flex-col gap-4 rounded-[4px] border border-[var(--border)] bg-[var(--card)] p-4">
      {/* Scenario Identity */}
      <div className="border-b border-[var(--border)] pb-3">
        <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">
          Assumptions
        </span>
        {renaming ? (
          <form
            onSubmit={handleRenameSubmit}
            className="mt-1 flex items-center gap-1.5"
          >
            <input
              autoFocus
              type="text"
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setNameDraft(scenario.name);
                  setRenaming(false);
                }
              }}
              className="min-w-0 flex-1 rounded-[3px] border border-[var(--ink)] bg-white px-2 py-1 text-sm font-medium outline-none"
              maxLength={80}
            />
            <button
              type="submit"
              aria-label="Save scenario name"
              className="rounded-[3px] bg-[var(--ink)] p-1.5 text-[var(--surface)]"
            >
              <Check className="h-3.5 w-3.5" />
            </button>
          </form>
        ) : (
          <div className="mt-0.5 flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-medium leading-snug tracking-[-0.01em] text-[var(--ink)]">
              {scenario.name}
            </h2>
            <button
              type="button"
              onClick={() => setRenaming(true)}
              aria-label="Rename scenario"
              title="Rename scenario"
              className="rounded-[3px] p-1 text-[var(--muted)] hover:bg-[var(--paper)] hover:text-[var(--ink)]"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
        <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
          {scenario.description}
        </p>
      </div>

      {/* Capital & Revenue Drivers */}
      <div className="space-y-3.5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--muted)]">
          Capital &amp; Revenue
        </p>

        <AssumptionField
          label="Starting Cash"
          testId="slider-starting-cash"
          value={assumptions.startingCash}
          kind="currency"
          currency={currency}
          sliderMin={0}
          sliderMax={3_000_000}
          sliderStep={10_000}
          hardMin={0}
          hardMax={500_000_000}
          onChange={(v) => onUpdateAssumption("startingCash", v)}
        />

        <AssumptionField
          label="Starting MRR"
          testId="slider-starting-mrr"
          value={assumptions.startingMrr}
          kind="currency"
          currency={currency}
          sliderMin={0}
          sliderMax={250_000}
          sliderStep={1_000}
          hardMin={0}
          hardMax={50_000_000}
          onChange={(v) => onUpdateAssumption("startingMrr", v)}
        />

        <AssumptionField
          label="Monthly Growth"
          testId="slider-growth"
          value={assumptions.monthlyGrowthPct}
          kind="percent"
          currency={currency}
          sliderMin={-15}
          sliderMax={30}
          sliderStep={0.5}
          hardMin={-50}
          hardMax={100}
          onChange={(v) => onUpdateAssumption("monthlyGrowthPct", v)}
        />

        <AssumptionField
          label="Monthly Churn"
          testId="slider-churn"
          value={assumptions.monthlyChurnPct}
          kind="percent"
          currency={currency}
          sliderMin={0}
          sliderMax={15}
          sliderStep={0.2}
          hardMin={0}
          hardMax={50}
          onChange={(v) => onUpdateAssumption("monthlyChurnPct", v)}
        />

        <AssumptionField
          label="Gross Margin"
          testId="slider-gross-margin"
          value={assumptions.grossMarginPct}
          kind="percent"
          currency={currency}
          sliderMin={20}
          sliderMax={98}
          sliderStep={1}
          hardMin={5}
          hardMax={100}
          onChange={(v) => onUpdateAssumption("grossMarginPct", v)}
        />
      </div>

      {/* Cost Structure */}
      <div className="space-y-3.5 border-t border-[var(--border)] pt-3.5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--muted)]">
          Team &amp; Operating Costs
        </p>

        <AssumptionField
          label="Team Headcount"
          testId="slider-headcount"
          value={assumptions.headcount}
          kind="integer"
          currency={currency}
          sliderMin={0}
          sliderMax={40}
          sliderStep={1}
          hardMin={0}
          hardMax={500}
          onChange={(v) => onUpdateAssumption("headcount", v)}
        />

        <AssumptionField
          label="Loaded Salary / mo"
          testId="slider-salary"
          value={assumptions.avgLoadedSalary}
          kind="currency"
          currency={currency}
          sliderMin={0}
          sliderMax={18_000}
          sliderStep={200}
          hardMin={0}
          hardMax={100_000}
          onChange={(v) => onUpdateAssumption("avgLoadedSalary", v)}
        />

        <AssumptionField
          label="Fixed Monthly OpEx"
          testId="slider-fixed-opex"
          value={assumptions.fixedOpex}
          kind="currency"
          currency={currency}
          sliderMin={0}
          sliderMax={60_000}
          sliderStep={500}
          hardMin={0}
          hardMax={50_000_000}
          onChange={(v) => onUpdateAssumption("fixedOpex", v)}
        />

        <AssumptionField
          label="Marketing (% Rev)"
          testId="slider-marketing"
          value={assumptions.marketingPctOfRev}
          kind="percent"
          currency={currency}
          sliderMin={0}
          sliderMax={50}
          sliderStep={1}
          hardMin={0}
          hardMax={100}
          onChange={(v) => onUpdateAssumption("marketingPctOfRev", v)}
        />
      </div>

      {/* Planned Milestones / Events */}
      <div className="space-y-2.5 border-t border-[var(--border)] pt-3.5">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--muted)]">
            Planned Events ({events.length})
          </p>
          <button
            type="button"
            data-testid="add-event-toggle"
            onClick={() => {
              setEvError(null);
              if (!showEventForm) {
                setEvAmountDraft(
                  String(Math.round(convertFromUsd(7000, currency)))
                );
              }
              setShowEventForm((v) => !v);
            }}
            className="inline-flex items-center gap-1 rounded-[3px] border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-xs font-medium text-[var(--ink)] hover:border-[var(--border-strong)]"
          >
            <Plus className="h-3 w-3" />
            Add
          </button>
        </div>

        {showEventForm && (
          <form
            onSubmit={handleCreateEvent}
            noValidate
            className="space-y-2.5 rounded-[4px] border border-[var(--border)] bg-[var(--surface)] p-3"
          >
            <div>
              <label
                htmlFor="event-label-input"
                className="block text-[11px] font-medium text-[var(--muted)]"
              >
                Label
              </label>
              <input
                id="event-label-input"
                data-testid="event-label-input"
                type="text"
                placeholder="e.g. Senior Designer or Bridge Round"
                value={evLabel}
                onChange={(e) => {
                  setEvLabel(e.target.value);
                  setEvError(null);
                }}
                className="mt-1 w-full rounded-[3px] border border-[var(--border)] bg-white px-2 py-1 text-xs outline-none focus:border-[var(--ink)]"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label
                  htmlFor="event-type-select"
                  className="block text-[11px] font-medium text-[var(--muted)]"
                >
                  Type
                </label>
                <select
                  id="event-type-select"
                  data-testid="event-type-select"
                  value={evType}
                  onChange={(e) =>
                    setEvType(e.target.value as ScenarioEvent["type"])
                  }
                  className="mt-1 w-full rounded-[3px] border border-[var(--border)] bg-white px-1.5 py-1 text-xs outline-none focus:border-[var(--ink)]"
                >
                  <option value="hire">Hire /mo</option>
                  <option value="funding">Funding +</option>
                  <option value="expense">One-off −</option>
                  <option value="capex">CapEx −</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="event-month-input"
                  className="block text-[11px] font-medium text-[var(--muted)]"
                >
                  Month (1–{horizonMonths})
                </label>
                <input
                  id="event-month-input"
                  data-testid="event-month-input"
                  type="text"
                  inputMode="numeric"
                  value={evMonthDraft}
                  onChange={(e) => {
                    setEvMonthDraft(
                      sanitizeNumericDraft(e.target.value, {
                        allowNegative: false,
                        allowDecimal: false,
                      })
                    );
                    setEvError(null);
                  }}
                  placeholder="6"
                  className="mt-1 w-full rounded-[3px] border border-[var(--border)] bg-white px-2 py-1 font-mono text-xs tabular outline-none focus:border-[var(--ink)]"
                />
              </div>

              <div>
                <label
                  htmlFor="event-amount-input"
                  className="block text-[11px] font-medium text-[var(--muted)]"
                >
                  Amount ({symbol})
                </label>
                <input
                  id="event-amount-input"
                  data-testid="event-amount-input"
                  type="text"
                  inputMode="numeric"
                  value={evAmountDraft}
                  onChange={(e) => {
                    setEvAmountDraft(
                      sanitizeNumericDraft(e.target.value, {
                        allowNegative: false,
                        allowDecimal: false,
                      })
                    );
                    setEvError(null);
                  }}
                  placeholder="7000"
                  className="mt-1 w-full rounded-[3px] border border-[var(--border)] bg-white px-2 py-1 font-mono text-xs tabular outline-none focus:border-[var(--ink)]"
                />
              </div>
            </div>

            {evError && (
              <p className="text-[11px] font-medium text-[var(--copper)]">
                {evError}
              </p>
            )}

            <div className="flex justify-end gap-1.5 pt-0.5">
              <button
                type="button"
                onClick={() => {
                  setShowEventForm(false);
                  setEvError(null);
                }}
                className="rounded-[3px] px-2 py-1 text-xs text-[var(--muted)] hover:text-[var(--ink)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                data-testid="event-submit-btn"
                className="rounded-[3px] bg-[var(--ink)] px-2.5 py-1 text-xs font-medium text-[var(--surface)] hover:bg-[#2c2b28]"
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
              className="flex items-center justify-between gap-2 rounded-[3px] border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs"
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
                  {ev.type === "funding" ? "+" : "−"}
                  {formatCurrency(ev.amount, currency, true)}
                  {ev.type === "hire" ? "/mo" : " one-off"}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onRemoveEvent(ev.id)}
                aria-label={`Remove ${ev.label}`}
                className="rounded-[3px] p-1 text-[var(--muted)] hover:bg-[var(--copper-soft)] hover:text-[var(--copper)]"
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
