"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { computeProjection } from "@/lib/finance";
import { scenarioKeys } from "@/lib/queryKeys";
import {
  applyScenarioPatch,
  useCommentsQuery,
  useCreateScenarioMutation,
  useDeleteScenarioMutation,
  useDuplicateScenarioMutation,
  useScenariosQuery,
  useUpdateScenarioMutation,
} from "@/hooks/useScenarios";
import { useRealtimeSync } from "@/hooks/useRealtimeSync";
import {
  useWorkspaceStore,
  type WorkspaceTab,
} from "@/store/workspaceStore";
import { ScenarioToolbar } from "@/components/ScenarioToolbar";
import { KpiStrip } from "@/components/KpiStrip";
import { AssumptionsSidebar } from "@/components/AssumptionsSidebar";
import { ChartsPanel } from "@/components/ChartsPanel";
import { ProjectionGrid } from "@/components/ProjectionGrid";
import { SensitivityMatrix } from "@/components/SensitivityMatrix";
import { CommentsDrawer } from "@/components/CommentsDrawer";
import { InsightsPanel } from "@/components/InsightsPanel";
import { HowItWorksModal } from "@/components/HowItWorksModal";
import { ScenarioComparisonTable } from "@/components/ScenarioComparisonTable";
import type {
  Assumptions,
  MonthOverride,
  Scenario,
  ScenarioEvent,
  UpdateScenarioInput,
} from "@/types/scenario";

export function RunwayWorkspace() {
  useRealtimeSync();

  const queryClient = useQueryClient();
  const { data: scenarios = [] } = useScenariosQuery();
  const updateScenario = useUpdateScenarioMutation();
  const createScenario = useCreateScenarioMutation();
  const duplicateScenario = useDuplicateScenarioMutation();
  const deleteScenario = useDeleteScenarioMutation();

  const activeScenarioId = useWorkspaceStore((s) => s.activeScenarioId);
  const compareScenarioId = useWorkspaceStore((s) => s.compareScenarioId);
  const horizonMonths = useWorkspaceStore((s) => s.horizonMonths);
  const currency = useWorkspaceStore((s) => s.currency);
  const activeTab = useWorkspaceStore((s) => s.activeTab);
  const commentsOpen = useWorkspaceStore((s) => s.commentsOpen);
  const howItWorksOpen = useWorkspaceStore((s) => s.howItWorksOpen);
  const realtimeConnected = useWorkspaceStore((s) => s.realtimeConnected);
  const activeViewers = useWorkspaceStore((s) => s.activeViewers);
  const toast = useWorkspaceStore((s) => s.toast);
  const history = useWorkspaceStore((s) => s.history);

  const setActiveScenarioId = useWorkspaceStore((s) => s.setActiveScenarioId);
  const setCompareScenarioId = useWorkspaceStore((s) => s.setCompareScenarioId);
  const setHorizonMonths = useWorkspaceStore((s) => s.setHorizonMonths);
  const setCurrency = useWorkspaceStore((s) => s.setCurrency);
  const setActiveTab = useWorkspaceStore((s) => s.setActiveTab);
  const setCommentsOpen = useWorkspaceStore((s) => s.setCommentsOpen);
  const setHowItWorksOpen = useWorkspaceStore((s) => s.setHowItWorksOpen);
  const showToast = useWorkspaceStore((s) => s.showToast);
  const clearToast = useWorkspaceStore((s) => s.clearToast);
  const pushSnapshot = useWorkspaceStore((s) => s.pushSnapshot);
  const popUndo = useWorkspaceStore((s) => s.popUndo);
  const popRedo = useWorkspaceStore((s) => s.popRedo);

  // Coalesce rapid slider drags into a single undo checkpoint and debounced PATCH
  const lastSliderEditRef = useRef<{ key: string; ts: number }>({
    key: "",
    ts: 0,
  });
  const pendingPatchRef = useRef<{
    scenarioId: string;
    assumptions: Partial<Assumptions>;
  } | null>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flushPendingAssumptionPatch = useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    const pending = pendingPatchRef.current;
    if (!pending) return;
    pendingPatchRef.current = null;
    updateScenario.mutate({
      id: pending.scenarioId,
      patch: { assumptions: pending.assumptions },
      skipOptimistic: true,
    });
  }, [updateScenario]);

  // Flush any pending debounced edits on unmount
  useEffect(() => {
    return () => {
      flushPendingAssumptionPatch();
    };
  }, [flushPendingAssumptionPatch]);

  const activeScenario: Scenario | undefined = useMemo(() => {
    return scenarios.find((s) => s.id === activeScenarioId) ?? scenarios[0];
  }, [scenarios, activeScenarioId]);

  const compareScenario: Scenario | null = useMemo(() => {
    if (!compareScenarioId || !activeScenario) return null;
    if (compareScenarioId === activeScenario.id) return null;
    return scenarios.find((s) => s.id === compareScenarioId) ?? null;
  }, [scenarios, compareScenarioId, activeScenario]);

  const { data: comments = [] } = useCommentsQuery(activeScenario?.id ?? "");

  const projection = useMemo(() => {
    if (!activeScenario) return null;
    return computeProjection(activeScenario, horizonMonths);
  }, [activeScenario, horizonMonths]);

  const compareProjection = useMemo(() => {
    if (!compareScenario) return null;
    return computeProjection(compareScenario, horizonMonths);
  }, [compareScenario, horizonMonths]);

  // Auto-dismiss toast
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => clearToast(), 2800);
    return () => clearTimeout(t);
  }, [toast, clearToast]);

  const handleSelectScenario = useCallback(
    (id: string) => {
      flushPendingAssumptionPatch();
      setActiveScenarioId(id);
    },
    [flushPendingAssumptionPatch, setActiveScenarioId]
  );

  const handleUndo = useCallback(() => {
    if (!activeScenario) return;
    // Cancel any debounced write before restoring the previous snapshot
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    pendingPatchRef.current = null;

    const snap = popUndo(activeScenario);
    if (!snap) return;
    updateScenario.mutate({
      id: activeScenario.id,
      patch: snap,
    });
    showToast("Undid last change");
  }, [activeScenario, popUndo, updateScenario, showToast]);

  const handleRedo = useCallback(() => {
    if (!activeScenario) return;
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    pendingPatchRef.current = null;

    const snap = popRedo(activeScenario);
    if (!snap) return;
    updateScenario.mutate({
      id: activeScenario.id,
      patch: snap,
    });
    showToast("Redid change");
  }, [activeScenario, popRedo, updateScenario, showToast]);

  // Global keyboard shortcuts for Undo / Redo
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleUndo, handleRedo]);

  if (!activeScenario || !projection) {
    return (
      <div className="flex min-h-screen items-center justify-center font-mono text-sm text-[var(--muted)]">
        Loading Runway Studio…
      </div>
    );
  }

  const bucket = history[activeScenario.id];
  const canUndo = (bucket?.past.length ?? 0) > 0;
  const canRedo = (bucket?.future.length ?? 0) > 0;

  const handleUpdateAssumption = <K extends keyof Assumptions>(
    key: K,
    value: Assumptions[K]
  ) => {
    const now = Date.now();
    if (
      lastSliderEditRef.current.key !== String(key) ||
      now - lastSliderEditRef.current.ts > 700
    ) {
      pushSnapshot(activeScenario);
    }
    lastSliderEditRef.current = { key: String(key), ts: now };

    const partialPatch = { [key]: value } as Partial<Assumptions>;

    // Instant optimistic cache update for 60fps sliders & charts
    queryClient.setQueryData<Scenario[]>(scenarioKeys.list(), (old) =>
      old
        ? old.map((s) =>
            s.id === activeScenario.id
              ? applyScenarioPatch(s, { assumptions: partialPatch })
              : s
          )
        : old
    );
    queryClient.setQueryData<Scenario>(
      scenarioKeys.detail(activeScenario.id),
      (old) =>
        old ? applyScenarioPatch(old, { assumptions: partialPatch }) : old
    );

    // Debounce the network PATCH to prevent out-of-order slider race conditions
    if (
      pendingPatchRef.current &&
      pendingPatchRef.current.scenarioId !== activeScenario.id
    ) {
      flushPendingAssumptionPatch();
    }

    pendingPatchRef.current = {
      scenarioId: activeScenario.id,
      assumptions: {
        ...(pendingPatchRef.current?.assumptions ?? {}),
        ...partialPatch,
      },
    };

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = setTimeout(() => {
      flushPendingAssumptionPatch();
    }, 220);
  };

  const handleRenameScenario = (name: string) => {
    flushPendingAssumptionPatch();
    updateScenario.mutate({
      id: activeScenario.id,
      patch: { name },
    });
    showToast(`Renamed to "${name}"`);
  };

  const handleApplyInsightPatch = (
    patch: UpdateScenarioInput,
    toastMsg: string
  ) => {
    flushPendingAssumptionPatch();
    pushSnapshot(activeScenario);
    updateScenario.mutate({
      id: activeScenario.id,
      patch,
    });
    showToast(toastMsg);
  };

  const handleApplySensitivityPair = (growthPct: number, churnPct: number) => {
    flushPendingAssumptionPatch();
    pushSnapshot(activeScenario);
    updateScenario.mutate({
      id: activeScenario.id,
      patch: {
        assumptions: {
          monthlyGrowthPct: growthPct,
          monthlyChurnPct: churnPct,
        },
      },
    });
    showToast(`Applied ${growthPct}% growth · ${churnPct}% churn`);
  };

  const handleAddEvent = (event: Omit<ScenarioEvent, "id">) => {
    flushPendingAssumptionPatch();
    pushSnapshot(activeScenario);
    const nextEvents: ScenarioEvent[] = [
      ...activeScenario.events,
      { ...event, id: `ev-${Date.now()}` },
    ].sort((a, b) => a.monthIndex - b.monthIndex);

    updateScenario.mutate({
      id: activeScenario.id,
      patch: { events: nextEvents },
    });
    showToast(`Added "${event.label}" in Month ${event.monthIndex}`);
  };

  const handleRemoveEvent = (eventId: string) => {
    flushPendingAssumptionPatch();
    pushSnapshot(activeScenario);
    const nextEvents = activeScenario.events.filter((e) => e.id !== eventId);
    updateScenario.mutate({
      id: activeScenario.id,
      patch: { events: nextEvents },
    });
    showToast("Removed planned event");
  };

  const handleOverrideCell = (
    monthIndex: number,
    field: "revenue" | "payroll" | "fixedOpex",
    valueUsd: number | undefined
  ) => {
    flushPendingAssumptionPatch();
    pushSnapshot(activeScenario);
    const nextOverrides: Record<string, MonthOverride> = JSON.parse(
      JSON.stringify(activeScenario.overrides)
    );
    const key = String(monthIndex);
    const existing = { ...(nextOverrides[key] ?? {}) };

    if (valueUsd === undefined) {
      delete existing[field];
    } else {
      existing[field] = valueUsd;
    }

    if (Object.keys(existing).length === 0) {
      delete nextOverrides[key];
    } else {
      nextOverrides[key] = existing;
    }

    updateScenario.mutate({
      id: activeScenario.id,
      patch: { overrides: nextOverrides },
    });
    showToast(
      valueUsd === undefined
        ? `Reset Month ${monthIndex} ${field}`
        : `Overrode Month ${monthIndex} ${field}`
    );
  };

  const handleClearAllOverrides = () => {
    flushPendingAssumptionPatch();
    pushSnapshot(activeScenario);
    updateScenario.mutate({
      id: activeScenario.id,
      patch: { overrides: {} },
    });
    showToast("Cleared all monthly overrides");
  };

  const handleCreateScenario = (name: string) => {
    flushPendingAssumptionPatch();
    createScenario.mutate(
      {
        name,
        tag: "custom",
        description: `Custom scenario cloned from ${activeScenario.name}.`,
        assumptions: { ...activeScenario.assumptions },
        events: activeScenario.events.map((e, i) => ({
          ...e,
          id: `ev-new-${Date.now()}-${i}`,
        })),
        overrides: {},
      },
      {
        onSuccess: (created) => {
          setActiveScenarioId(created.id);
          showToast(`Created "${created.name}"`);
        },
      }
    );
  };

  const handleDuplicate = () => {
    flushPendingAssumptionPatch();
    duplicateScenario.mutate(activeScenario.id, {
      onSuccess: (created) => {
        setActiveScenarioId(created.id);
        showToast(`Duplicated as "${created.name}"`);
      },
    });
  };

  const handleDelete = () => {
    if (scenarios.length <= 1) return;
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    pendingPatchRef.current = null;
    const deletedId = activeScenario.id;
    const fallback = scenarios.find((s) => s.id !== deletedId);
    deleteScenario.mutate(deletedId, {
      onSuccess: () => {
        if (fallback) setActiveScenarioId(fallback.id);
        if (compareScenarioId === deletedId) setCompareScenarioId(null);
        showToast("Deleted scenario");
      },
    });
  };

  const handleCopyShareLink = async () => {
    flushPendingAssumptionPatch();
    const shareUrl = `${window.location.origin}/share/${activeScenario.id}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast("Copied read-only share link");
    } catch {
      showToast(`Share URL: /share/${activeScenario.id}`);
    }
  };

  return (
    <div className="min-h-screen pb-12">
      <ScenarioToolbar
        scenarios={scenarios}
        activeScenario={activeScenario}
        compareScenarioId={compareScenario?.id ?? null}
        horizonMonths={horizonMonths}
        currency={currency}
        canUndo={canUndo}
        canRedo={canRedo}
        realtimeConnected={realtimeConnected}
        activeViewers={activeViewers}
        commentCount={comments.length}
        isSaving={updateScenario.isPending}
        onSelectScenario={handleSelectScenario}
        onSelectCompare={setCompareScenarioId}
        onSelectHorizon={setHorizonMonths}
        onSelectCurrency={setCurrency}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onDuplicate={handleDuplicate}
        onDelete={handleDelete}
        onCreateNew={handleCreateScenario}
        onOpenComments={() => setCommentsOpen(true)}
        onOpenHowItWorks={() => setHowItWorksOpen(true)}
        onCopyShareLink={handleCopyShareLink}
      />

      <main className="mx-auto max-w-[1600px] space-y-5 px-4 pt-5 lg:px-6">
        <KpiStrip
          summary={projection.summary}
          compareSummary={compareProjection?.summary ?? null}
          compareName={compareScenario?.name ?? null}
          horizonMonths={horizonMonths}
          currency={currency}
        />

        <InsightsPanel
          scenario={activeScenario}
          projection={projection}
          horizonMonths={horizonMonths}
          currency={currency}
          onApplyPatch={handleApplyInsightPatch}
        />

        {/* Workspace View Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-[4px] border border-[var(--border)] bg-[var(--surface)] p-0.5 text-xs">
            {(
              [
                ["overview", "Overview"],
                ["ledger", "Cash-Flow Ledger"],
                ["sensitivity", "Sensitivity Matrix"],
                ["compare", "Compare All"],
              ] as [WorkspaceTab, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                data-testid={`view-tab-${key}`}
                onClick={() => setActiveTab(key)}
                className={`rounded-[3px] px-3 py-1.5 font-medium transition ${
                  activeTab === key
                    ? "bg-[var(--ink)] text-[var(--surface)]"
                    : "text-[var(--muted)] hover:text-[var(--ink)]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <p className="text-xs text-[var(--muted)]">
            <kbd className="rounded-[3px] border border-[var(--border)] bg-[var(--card)] px-1.5 py-0.5 font-mono text-[10px]">
              Ctrl+Z
            </kbd>{" "}
            Undo ·{" "}
            <kbd className="rounded-[3px] border border-[var(--border)] bg-[var(--card)] px-1.5 py-0.5 font-mono text-[10px]">
              Ctrl+Shift+Z
            </kbd>{" "}
            Redo
          </p>
        </div>

        {/* Main Workspace Body */}
        {activeTab === "ledger" ? (
          <ProjectionGrid
            scenario={activeScenario}
            rows={projection.rows}
            currency={currency}
            onOverrideCell={handleOverrideCell}
            onClearAllOverrides={handleClearAllOverrides}
          />
        ) : activeTab === "compare" ? (
          <ScenarioComparisonTable
            scenarios={scenarios}
            activeScenarioId={activeScenario.id}
            compareScenarioId={compareScenario?.id ?? null}
            horizonMonths={horizonMonths}
            currency={currency}
            onSelectActive={handleSelectScenario}
            onSelectCompare={setCompareScenarioId}
          />
        ) : (
          <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[336px_minmax(0,1fr)]">
            <AssumptionsSidebar
              scenario={activeScenario}
              currency={currency}
              horizonMonths={horizonMonths}
              onUpdateAssumption={handleUpdateAssumption}
              onRenameScenario={handleRenameScenario}
              onAddEvent={handleAddEvent}
              onRemoveEvent={handleRemoveEvent}
            />

            <div className="min-w-0 space-y-5">
              {activeTab === "overview" ? (
                <>
                  <ChartsPanel
                    scenario={activeScenario}
                    rows={projection.rows}
                    summary={projection.summary}
                    compareScenario={compareScenario}
                    compareRows={compareProjection?.rows ?? null}
                    currency={currency}
                  />
                  <ProjectionGrid
                    scenario={activeScenario}
                    rows={projection.rows}
                    currency={currency}
                    onOverrideCell={handleOverrideCell}
                    onClearAllOverrides={handleClearAllOverrides}
                  />
                </>
              ) : (
                <>
                  <SensitivityMatrix
                    scenario={activeScenario}
                    horizonMonths={horizonMonths}
                    currency={currency}
                    onApplyPair={handleApplySensitivityPair}
                  />
                  <ChartsPanel
                    scenario={activeScenario}
                    rows={projection.rows}
                    summary={projection.summary}
                    compareScenario={compareScenario}
                    compareRows={compareProjection?.rows ?? null}
                    currency={currency}
                  />
                </>
              )}
            </div>
          </div>
        )}
      </main>

      <CommentsDrawer
        scenarioId={activeScenario.id}
        scenarioName={activeScenario.name}
        open={commentsOpen}
        onClose={() => setCommentsOpen(false)}
      />

      <HowItWorksModal
        open={howItWorksOpen}
        onClose={() => setHowItWorksOpen(false)}
      />

      {toast && (
        <div
          role="status"
          data-testid="workspace-toast"
          className="fixed bottom-5 right-5 z-50 rounded-[4px] border border-[var(--ink)] bg-[var(--ink)] px-3.5 py-2 text-xs font-medium text-[var(--surface)] shadow-md"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
