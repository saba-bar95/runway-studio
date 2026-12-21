"use client";

import { useRef } from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { scenarioKeys } from "@/lib/queryKeys";
import type {
  CreateCommentInput,
  CreateScenarioInput,
  Scenario,
  ScenarioComment,
  UpdateScenarioInput,
} from "@/types/scenario";

export { scenarioKeys };

export async function fetchScenarios(): Promise<Scenario[]> {
  const res = await fetch("/api/scenarios", { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to fetch scenarios");
  const data = (await res.json()) as { scenarios: Scenario[] };
  return data.scenarios;
}

export async function fetchScenario(id: string): Promise<Scenario> {
  const res = await fetch(`/api/scenarios/${encodeURIComponent(id)}`, {
    cache: "no-store",
  });
  if (!res.ok) throw new Error("Failed to fetch scenario");
  const data = (await res.json()) as { scenario: Scenario };
  return data.scenario;
}

export async function fetchComments(
  scenarioId: string
): Promise<ScenarioComment[]> {
  const res = await fetch(
    `/api/scenarios/${encodeURIComponent(scenarioId)}/comments`,
    { cache: "no-store" }
  );
  if (!res.ok) throw new Error("Failed to fetch comments");
  const data = (await res.json()) as { comments: ScenarioComment[] };
  return data.comments;
}

export function useScenariosQuery() {
  return useQuery({
    queryKey: scenarioKeys.list(),
    queryFn: fetchScenarios,
  });
}

export function useScenarioQuery(id: string) {
  return useQuery({
    queryKey: scenarioKeys.detail(id),
    queryFn: () => fetchScenario(id),
    enabled: Boolean(id),
  });
}

export function useCommentsQuery(scenarioId: string) {
  return useQuery({
    queryKey: scenarioKeys.comments(scenarioId),
    queryFn: () => fetchComments(scenarioId),
    enabled: Boolean(scenarioId),
  });
}

export function applyScenarioPatch(
  s: Scenario,
  patch: UpdateScenarioInput
): Scenario {
  return {
    ...s,
    name: patch.name ?? s.name,
    tag: patch.tag ?? s.tag,
    description: patch.description ?? s.description,
    assumptions: patch.assumptions
      ? { ...s.assumptions, ...patch.assumptions }
      : s.assumptions,
    events: patch.events ?? s.events,
    overrides: patch.overrides ?? s.overrides,
    updatedAt: new Date().toISOString(),
    version: s.version + 1,
  };
}

export function useUpdateScenarioMutation() {
  const queryClient = useQueryClient();
  // Monotonic sequence per scenario so out-of-order responses never overwrite newer edits
  const seqByScenarioRef = useRef<Record<string, number>>({});

  return useMutation({
    mutationFn: async ({
      id,
      patch,
    }: {
      id: string;
      patch: UpdateScenarioInput;
      skipOptimistic?: boolean;
    }): Promise<Scenario> => {
      const res = await fetch(`/api/scenarios/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to update scenario");
      }
      const data = (await res.json()) as { scenario: Scenario };
      return data.scenario;
    },
    onMutate: async ({ id, patch, skipOptimistic }) => {
      const seq = (seqByScenarioRef.current[id] ?? 0) + 1;
      seqByScenarioRef.current[id] = seq;

      await queryClient.cancelQueries({ queryKey: scenarioKeys.list() });
      await queryClient.cancelQueries({ queryKey: scenarioKeys.detail(id) });

      const prevList = queryClient.getQueryData<Scenario[]>(scenarioKeys.list());
      const prevDetail = queryClient.getQueryData<Scenario>(
        scenarioKeys.detail(id)
      );

      if (!skipOptimistic) {
        if (prevList) {
          queryClient.setQueryData<Scenario[]>(
            scenarioKeys.list(),
            prevList.map((s) => (s.id === id ? applyScenarioPatch(s, patch) : s))
          );
        }

        if (prevDetail) {
          queryClient.setQueryData<Scenario>(
            scenarioKeys.detail(id),
            applyScenarioPatch(prevDetail, patch)
          );
        }
      }

      return { prevList, prevDetail, id, seq };
    },
    onError: (_err, _vars, context) => {
      if (!context) return;
      // Only roll back if no newer local mutation has superseded this one
      if (seqByScenarioRef.current[context.id] !== context.seq) return;
      if (context.prevList) {
        queryClient.setQueryData(scenarioKeys.list(), context.prevList);
      }
      if (context.prevDetail) {
        queryClient.setQueryData(
          scenarioKeys.detail(context.id),
          context.prevDetail
        );
      }
    },
    onSuccess: (updated, _vars, context) => {
      if (context && seqByScenarioRef.current[context.id] !== context.seq) {
        // A newer optimistic edit is already in progress; keep local state intact
        return;
      }
      queryClient.setQueryData<Scenario[]>(scenarioKeys.list(), (old) =>
        old
          ? old.map((s) => (s.id === updated.id ? updated : s))
          : [updated]
      );
      queryClient.setQueryData(scenarioKeys.detail(updated.id), updated);
    },
  });
}

export function useCreateScenarioMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: CreateScenarioInput): Promise<Scenario> => {
      const res = await fetch("/api/scenarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      if (!res.ok) throw new Error("Failed to create scenario");
      const data = (await res.json()) as { scenario: Scenario };
      return data.scenario;
    },
    onSuccess: (created) => {
      queryClient.setQueryData<Scenario[]>(scenarioKeys.list(), (old) => {
        if (!old) return [created];
        if (old.some((s) => s.id === created.id)) return old;
        return [...old, created];
      });
    },
  });
}

export function useDuplicateScenarioMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string): Promise<Scenario> => {
      const res = await fetch(
        `/api/scenarios/${encodeURIComponent(id)}/duplicate`,
        { method: "POST" }
      );
      if (!res.ok) throw new Error("Failed to duplicate scenario");
      const data = (await res.json()) as { scenario: Scenario };
      return data.scenario;
    },
    onSuccess: (created) => {
      queryClient.setQueryData<Scenario[]>(scenarioKeys.list(), (old) => {
        if (!old) return [created];
        if (old.some((s) => s.id === created.id)) return old;
        return [...old, created];
      });
    },
  });
}

export function useDeleteScenarioMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string): Promise<string> => {
      const res = await fetch(`/api/scenarios/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to delete scenario");
      }
      return id;
    },
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: scenarioKeys.list() });
      const prevList = queryClient.getQueryData<Scenario[]>(scenarioKeys.list());
      if (prevList) {
        queryClient.setQueryData<Scenario[]>(
          scenarioKeys.list(),
          prevList.filter((s) => s.id !== id)
        );
      }
      return { prevList };
    },
    onError: (_err, _id, ctx) => {
      if (ctx?.prevList) {
        queryClient.setQueryData(scenarioKeys.list(), ctx.prevList);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: scenarioKeys.list() });
    },
  });
}

export function useCreateCommentMutation(scenarioId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: CreateCommentInput): Promise<ScenarioComment> => {
      const res = await fetch(
        `/api/scenarios/${encodeURIComponent(scenarioId)}/comments`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        }
      );
      if (!res.ok) throw new Error("Failed to post comment");
      const data = (await res.json()) as { comment: ScenarioComment };
      return data.comment;
    },
    onMutate: async (input) => {
      await queryClient.cancelQueries({
        queryKey: scenarioKeys.comments(scenarioId),
      });
      const prev = queryClient.getQueryData<ScenarioComment[]>(
        scenarioKeys.comments(scenarioId)
      );
      const optimistic: ScenarioComment = {
        id: `optimistic-${Date.now()}`,
        scenarioId,
        author: input.author,
        metricTag: input.metricTag,
        body: input.body,
        createdAt: new Date().toISOString(),
      };
      queryClient.setQueryData<ScenarioComment[]>(
        scenarioKeys.comments(scenarioId),
        [optimistic, ...(prev ?? [])]
      );
      return { prev, optimisticId: optimistic.id };
    },
    onError: (_err, _input, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(scenarioKeys.comments(scenarioId), ctx.prev);
      }
    },
    onSuccess: (created, _vars, ctx) => {
      queryClient.setQueryData<ScenarioComment[]>(
        scenarioKeys.comments(scenarioId),
        (old) => {
          const filtered = (old ?? []).filter(
            (c) => c.id !== ctx?.optimisticId && c.id !== created.id
          );
          return [created, ...filtered];
        }
      );
    },
  });
}
