"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Copy,
  ExternalLink,
  MessageSquare,
  Plus,
  Redo2,
  Share2,
  Trash2,
  Undo2,
  Users,
} from "lucide-react";
import { CURRENCY_RATES, type CurrencyCode, type Scenario } from "@/types/scenario";

interface ScenarioToolbarProps {
  scenarios: Scenario[];
  activeScenario: Scenario;
  compareScenarioId: string | null;
  horizonMonths: 12 | 24 | 36 | 60;
  currency: CurrencyCode;
  canUndo: boolean;
  canRedo: boolean;
  realtimeConnected: boolean;
  activeViewers: number;
  commentCount: number;
  isSaving: boolean;
  onSelectScenario: (id: string) => void;
  onSelectCompare: (id: string | null) => void;
  onSelectHorizon: (months: 12 | 24 | 36 | 60) => void;
  onSelectCurrency: (currency: CurrencyCode) => void;
  onUndo: () => void;
  onRedo: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onCreateNew: (name: string) => void;
  onOpenComments: () => void;
  onCopyShareLink: () => void;
}

export function ScenarioToolbar({
  scenarios,
  activeScenario,
  compareScenarioId,
  horizonMonths,
  currency,
  canUndo,
  canRedo,
  realtimeConnected,
  activeViewers,
  commentCount,
  isSaving,
  onSelectScenario,
  onSelectCompare,
  onSelectHorizon,
  onSelectCurrency,
  onUndo,
  onRedo,
  onDuplicate,
  onDelete,
  onCreateNew,
  onOpenComments,
  onCopyShareLink,
}: ScenarioToolbarProps) {
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onCreateNew(newName.trim());
    setNewName("");
    setCreating(false);
  };

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--paper)]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1600px] flex-col gap-2.5 px-4 py-3 lg:px-6">
        {/* Top Row: Brand, Presence, Undo/Redo, Share, Comments */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex items-baseline gap-1 font-mono text-base font-semibold tracking-tight text-[var(--ink)]"
            >
              <span>runway</span>
              <span className="text-[var(--copper)]">.</span>
              <span>studio</span>
            </Link>
            <span className="hidden rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--muted)] sm:inline-block">
              Financial Scenario Workspace
            </span>
            {isSaving && (
              <span className="font-mono text-[11px] text-[var(--muted)]">
                Syncing…
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Live SSE Presence Pill */}
            <div
              title={
                realtimeConnected
                  ? "Connected to real-time SSE stream"
                  : "Reconnecting to SSE stream"
              }
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 font-mono text-[11px] text-[var(--muted)]"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  realtimeConnected
                    ? "bg-[var(--verdigris)]"
                    : "bg-[var(--amber)]"
                }`}
              />
              <Users className="h-3 w-3" />
              <span className="tabular">{activeViewers} live</span>
            </div>

            {/* Undo / Redo */}
            <div className="inline-flex items-center rounded-md border border-[var(--border)] bg-[var(--surface)]">
              <button
                type="button"
                data-testid="undo-btn"
                disabled={!canUndo}
                onClick={onUndo}
                title="Undo (Ctrl+Z)"
                className="inline-flex items-center gap-1 border-r border-[var(--border)] px-2.5 py-1.5 font-mono text-xs text-[var(--ink)] transition hover:bg-[var(--paper)] disabled:cursor-not-allowed disabled:opacity-35"
              >
                <Undo2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Undo</span>
              </button>
              <button
                type="button"
                data-testid="redo-btn"
                disabled={!canRedo}
                onClick={onRedo}
                title="Redo (Ctrl+Shift+Z)"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 font-mono text-xs text-[var(--ink)] transition hover:bg-[var(--paper)] disabled:cursor-not-allowed disabled:opacity-35"
              >
                <Redo2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Redo</span>
              </button>
            </div>

            {/* Comments Drawer Toggle */}
            <button
              type="button"
              data-testid="open-comments-btn"
              onClick={onOpenComments}
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 font-mono text-xs text-[var(--ink)] hover:border-[var(--border-strong)] hover:bg-[var(--card)]"
            >
              <MessageSquare className="h-3.5 w-3.5 text-[var(--copper)]" />
              <span>Notes</span>
              <span className="rounded bg-[var(--paper)] px-1.5 py-0.2 text-[10px] font-semibold tabular">
                {commentCount}
              </span>
            </button>

            {/* Share Read-Only Board */}
            <div className="inline-flex items-center rounded-md bg-[var(--ink)] text-[var(--surface)]">
              <button
                type="button"
                data-testid="copy-share-btn"
                onClick={onCopyShareLink}
                className="inline-flex items-center gap-1.5 border-r border-white/15 px-2.5 py-1.5 font-mono text-xs font-medium hover:bg-white/10"
              >
                <Share2 className="h-3.5 w-3.5" />
                Share
              </button>
              <Link
                href={`/share/${activeScenario.id}`}
                data-testid="open-share-link"
                target="_blank"
                title="Open read-only shared board in new tab"
                className="inline-flex items-center px-2 py-1.5 hover:bg-white/10"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>

        {/* Bottom Row: Scenario Pills, Compare, Horizon, Currency */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[var(--border)] pt-2.5">
          {/* Scenario Tabs + Actions */}
          <div className="flex flex-wrap items-center gap-1.5">
            {scenarios.map((s) => {
              const isActive = s.id === activeScenario.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  data-testid={`scenario-tab-${s.id}`}
                  onClick={() => onSelectScenario(s.id)}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition ${
                    isActive
                      ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--surface)]"
                      : "border-[var(--border)] bg-[var(--card)] text-[var(--ink)] hover:border-[var(--border-strong)]"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      s.tag === "upside"
                        ? "bg-[#2ea08c]"
                        : s.tag === "downside"
                          ? "bg-[#d46546]"
                          : s.tag === "base"
                            ? "bg-[#d19a47]"
                            : "bg-[#8d8578]"
                    }`}
                  />
                  <span>{s.name}</span>
                </button>
              );
            })}

            {creating ? (
              <form
                onSubmit={handleCreateSubmit}
                className="inline-flex items-center gap-1"
              >
                <input
                  autoFocus
                  data-testid="new-scenario-input"
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Scenario name..."
                  className="w-40 rounded-md border border-[var(--ink)] bg-white px-2 py-1 text-xs outline-none"
                />
                <button
                  type="submit"
                  data-testid="new-scenario-submit"
                  className="rounded-md bg-[var(--copper)] px-2 py-1 font-mono text-[11px] text-white"
                >
                  Create
                </button>
                <button
                  type="button"
                  onClick={() => setCreating(false)}
                  className="px-1.5 font-mono text-[11px] text-[var(--muted)]"
                >
                  ×
                </button>
              </form>
            ) : (
              <button
                type="button"
                data-testid="new-scenario-btn"
                onClick={() => setCreating(true)}
                className="inline-flex items-center gap-1 rounded-md border border-dashed border-[var(--border-strong)] px-2 py-1 font-mono text-[11px] text-[var(--muted)] hover:border-[var(--ink)] hover:text-[var(--ink)]"
              >
                <Plus className="h-3 w-3" />
                New
              </button>
            )}

            <button
              type="button"
              onClick={onDuplicate}
              title="Duplicate current scenario"
              className="rounded-md border border-[var(--border)] bg-[var(--surface)] p-1.5 text-[var(--muted)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>

            {scenarios.length > 1 && (
              <button
                type="button"
                data-testid="delete-scenario-btn"
                onClick={onDelete}
                title="Delete current scenario"
                className="rounded-md border border-[var(--border)] bg-[var(--surface)] p-1.5 text-[var(--muted)] hover:border-[var(--copper)] hover:text-[var(--copper)]"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Right Controls: Compare, Horizon, Currency */}
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
            <label className="inline-flex items-center gap-1.5 text-[var(--muted)]">
              <span>Compare:</span>
              <select
                aria-label="Compare against scenario"
                value={compareScenarioId ?? ""}
                onChange={(e) => onSelectCompare(e.target.value || null)}
                className="rounded-md border border-[var(--border)] bg-[var(--card)] px-2 py-1 text-xs text-[var(--ink)] outline-none"
              >
                <option value="">None</option>
                {scenarios
                  .filter((s) => s.id !== activeScenario.id)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
              </select>
            </label>

            <div className="inline-flex rounded-md border border-[var(--border)] bg-[var(--surface)] p-0.5">
              {([12, 24, 36, 60] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  data-testid={`horizon-${m}`}
                  onClick={() => onSelectHorizon(m)}
                  className={`rounded px-2 py-0.5 transition ${
                    horizonMonths === m
                      ? "bg-[var(--ink)] text-[var(--surface)]"
                      : "text-[var(--muted)] hover:text-[var(--ink)]"
                  }`}
                >
                  {m}m
                </button>
              ))}
            </div>

            <div className="inline-flex rounded-md border border-[var(--border)] bg-[var(--surface)] p-0.5">
              {(Object.keys(CURRENCY_RATES) as CurrencyCode[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  data-testid={`currency-${code}`}
                  onClick={() => onSelectCurrency(code)}
                  className={`rounded px-2 py-0.5 transition ${
                    currency === code
                      ? "bg-[var(--copper)] text-white"
                      : "text-[var(--muted)] hover:text-[var(--ink)]"
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
