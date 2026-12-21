"use client";

import { useEffect } from "react";
import { X } from "lucide-react";

interface HowItWorksModalProps {
  open: boolean;
  onClose: () => void;
}

export function HowItWorksModal({ open, onClose }: HowItWorksModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="how-it-works-title"
      data-testid="how-it-works-modal"
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-[#141413]/35 backdrop-blur-[1px]"
      />

      <div className="relative z-10 w-full max-w-2xl rounded-[4px] border border-[var(--border-strong)] bg-[var(--card)] shadow-xl">
        <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
          <div>
            <h2
              id="how-it-works-title"
              className="font-display text-xl font-medium tracking-[-0.015em] text-[var(--ink)]"
            >
              How Runway Studio Works
            </h2>
            <p className="mt-0.5 text-xs text-[var(--muted)]">
              Interactive cash-flow, unit-economics, and scenario modeling
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close guide"
            className="rounded-[3px] p-1.5 text-[var(--muted)] hover:bg-[var(--paper)] hover:text-[var(--ink)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 p-5">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="rounded-[3px] border border-[var(--border)] bg-[var(--surface)] p-3.5">
              <h3 className="text-xs font-semibold text-[var(--ink)]">
                Compare Scenarios
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
                Switch between Seed, Expansion, and Downside plans or create
                custom copies. Pick any baseline in{" "}
                <strong className="font-medium text-[var(--ink)]">
                  Compare
                </strong>{" "}
                to see live deltas on KPIs and charts, or open{" "}
                <strong className="font-medium text-[var(--ink)]">
                  Compare All
                </strong>{" "}
                for a side-by-side board summary.
              </p>
            </div>

            <div className="rounded-[3px] border border-[var(--border)] bg-[var(--surface)] p-3.5">
              <h3 className="text-xs font-semibold text-[var(--ink)]">
                Tune Drivers &amp; Events
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
                Drag sliders or type exact numbers directly in{" "}
                <span className="font-mono text-[11px] text-[var(--ink)]">
                  USD / EUR / GEL
                </span>
                . Add planned hires (recurring payroll), funding tranches, or
                one-off CapEx events by month.
              </p>
            </div>

            <div className="rounded-[3px] border border-[var(--border)] bg-[var(--surface)] p-3.5">
              <h3 className="text-xs font-semibold text-[var(--ink)]">
                Override Cells &amp; Sensitivity
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
                Click any underlined cell (
                <strong className="font-medium text-[var(--ink)]">
                  Revenue, Payroll, Fixed OpEx
                </strong>
                ) in the ledger to override a specific month, or click any cell
                in the 5×5{" "}
                <strong className="font-medium text-[var(--ink)]">
                  Sensitivity Matrix
                </strong>{" "}
                to apply that growth/churn pair.
              </p>
            </div>

            <div className="rounded-[3px] border border-[var(--border)] bg-[var(--surface)] p-3.5">
              <h3 className="text-xs font-semibold text-[var(--ink)]">
                Undo, Notes &amp; Live Sharing
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[var(--muted)]">
                Every edit, stress-test, and override supports{" "}
                <kbd className="rounded-[2px] border border-[var(--border)] bg-[var(--card)] px-1 font-mono text-[10px]">
                  Ctrl+Z
                </kbd>{" "}
                /{" "}
                <kbd className="rounded-[2px] border border-[var(--border)] bg-[var(--card)] px-1 font-mono text-[10px]">
                  Ctrl+Shift+Z
                </kbd>
                , scenario notes, CSV export, and read-only{" "}
                <span className="font-mono text-[11px] text-[var(--ink)]">
                  /share/[id]
                </span>{" "}
                links.
              </p>
            </div>
          </div>

          <div className="rounded-[3px] border border-[var(--border)] bg-[var(--paper)] p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--muted)]">
              Core Formulas
            </p>
            <dl className="mt-2 grid grid-cols-1 gap-x-4 gap-y-1.5 text-xs sm:grid-cols-2">
              <div>
                <dt className="inline font-semibold text-[var(--ink)]">
                  Cash Runway:
                </dt>{" "}
                <dd className="inline text-[var(--muted)]">
                  Months until ending cash crosses $0 (linearly interpolated).
                </dd>
              </div>
              <div>
                <dt className="inline font-semibold text-[var(--ink)]">
                  Operating Break-Even:
                </dt>{" "}
                <dd className="inline text-[var(--muted)]">
                  First month where Gross Profit ≥ Total OpEx.
                </dd>
              </div>
              <div>
                <dt className="inline font-semibold text-[var(--ink)]">
                  Burn Multiple:
                </dt>{" "}
                <dd className="inline text-[var(--muted)]">
                  Total Net Burn ÷ Net New ARR over the horizon.
                </dd>
              </div>
              <div>
                <dt className="inline font-semibold text-[var(--ink)]">
                  Run-Rate ARR:
                </dt>{" "}
                <dd className="inline text-[var(--muted)]">
                  Final month Revenue × 12.
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </div>
  );
}
