"use client";

import { create } from "zustand";
import type {
  Assumptions,
  CurrencyCode,
  MonthOverride,
  Scenario,
  ScenarioEvent,
} from "@/types/scenario";

export interface ScenarioSnapshot {
  assumptions: Assumptions;
  events: ScenarioEvent[];
  overrides: Record<string, MonthOverride>;
}

interface HistoryBucket {
  past: ScenarioSnapshot[];
  future: ScenarioSnapshot[];
}

export type WorkspaceTab = "overview" | "ledger" | "sensitivity" | "compare";

interface WorkspaceState {
  activeScenarioId: string;
  compareScenarioId: string | null;
  horizonMonths: 12 | 24 | 36 | 60;
  currency: CurrencyCode;
  activeTab: WorkspaceTab;
  commentsOpen: boolean;
  howItWorksOpen: boolean;
  realtimeConnected: boolean;
  activeViewers: number;
  toast: string | null;
  history: Record<string, HistoryBucket>;

  setActiveScenarioId: (id: string) => void;
  setCompareScenarioId: (id: string | null) => void;
  setHorizonMonths: (months: 12 | 24 | 36 | 60) => void;
  setCurrency: (currency: CurrencyCode) => void;
  setActiveTab: (tab: WorkspaceTab) => void;
  setCommentsOpen: (open: boolean) => void;
  setHowItWorksOpen: (open: boolean) => void;
  setRealtimeStatus: (connected: boolean, activeViewers: number) => void;
  showToast: (message: string) => void;
  clearToast: () => void;

  pushSnapshot: (scenario: Scenario) => void;
  popUndo: (scenario: Scenario) => ScenarioSnapshot | null;
  popRedo: (scenario: Scenario) => ScenarioSnapshot | null;
  canUndo: (scenarioId: string) => boolean;
  canRedo: (scenarioId: string) => boolean;
}

const MAX_HISTORY = 40;

function extractSnapshot(scenario: Scenario): ScenarioSnapshot {
  return {
    assumptions: { ...scenario.assumptions },
    events: scenario.events.map((e) => ({ ...e })),
    overrides: JSON.parse(JSON.stringify(scenario.overrides)),
  };
}

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  activeScenarioId: "base-case",
  compareScenarioId: "downside-defense",
  horizonMonths: 24,
  currency: "USD",
  activeTab: "overview",
  commentsOpen: false,
  howItWorksOpen: false,
  realtimeConnected: false,
  activeViewers: 1,
  toast: null,
  history: {},

  setActiveScenarioId: (id) => set({ activeScenarioId: id }),
  setCompareScenarioId: (id) => set({ compareScenarioId: id }),
  setHorizonMonths: (horizonMonths) => set({ horizonMonths }),
  setCurrency: (currency) => set({ currency }),
  setActiveTab: (activeTab) => set({ activeTab }),
  setCommentsOpen: (commentsOpen) => set({ commentsOpen }),
  setHowItWorksOpen: (howItWorksOpen) => set({ howItWorksOpen }),
  setRealtimeStatus: (realtimeConnected, activeViewers) =>
    set({ realtimeConnected, activeViewers }),
  showToast: (toast) => set({ toast }),
  clearToast: () => set({ toast: null }),

  pushSnapshot: (scenario) => {
    const snap = extractSnapshot(scenario);
    set((state) => {
      const bucket = state.history[scenario.id] ?? { past: [], future: [] };
      const past = [...bucket.past, snap].slice(-MAX_HISTORY);
      return {
        history: {
          ...state.history,
          [scenario.id]: { past, future: [] },
        },
      };
    });
  },

  popUndo: (scenario) => {
    const bucket = get().history[scenario.id];
    if (!bucket || bucket.past.length === 0) return null;

    const previous = bucket.past[bucket.past.length - 1];
    const currentSnap = extractSnapshot(scenario);

    set((state) => ({
      history: {
        ...state.history,
        [scenario.id]: {
          past: bucket.past.slice(0, -1),
          future: [currentSnap, ...bucket.future].slice(0, MAX_HISTORY),
        },
      },
    }));

    return previous;
  },

  popRedo: (scenario) => {
    const bucket = get().history[scenario.id];
    if (!bucket || bucket.future.length === 0) return null;

    const next = bucket.future[0];
    const currentSnap = extractSnapshot(scenario);

    set((state) => ({
      history: {
        ...state.history,
        [scenario.id]: {
          past: [...bucket.past, currentSnap].slice(-MAX_HISTORY),
          future: bucket.future.slice(1),
        },
      },
    }));

    return next;
  },

  canUndo: (scenarioId) => (get().history[scenarioId]?.past.length ?? 0) > 0,
  canRedo: (scenarioId) => (get().history[scenarioId]?.future.length ?? 0) > 0,
}));
