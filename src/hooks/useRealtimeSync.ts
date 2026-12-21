"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { scenarioKeys } from "@/lib/queryKeys";
import { useWorkspaceStore } from "@/store/workspaceStore";
import type {
  RealtimeEvent,
  Scenario,
  ScenarioComment,
} from "@/types/scenario";

/**
 * Subscribes to /api/stream (SSE) and keeps TanStack Query caches
 * synchronized in real time across tabs and shared read-only links.
 */
export function useRealtimeSync() {
  const queryClient = useQueryClient();
  const setRealtimeStatus = useWorkspaceStore((s) => s.setRealtimeStatus);

  useEffect(() => {
    let source: EventSource | null = null;
    let clientId: string | null = null;
    let heartbeat: ReturnType<typeof setInterval> | null = null;

    const connect = () => {
      source = new EventSource("/api/stream");

      source.onmessage = (msg) => {
        try {
          const event = JSON.parse(msg.data) as RealtimeEvent;

          switch (event.type) {
            case "connected":
              clientId = event.clientId;
              setRealtimeStatus(true, event.activeViewers);
              break;

            case "presence:updated":
              setRealtimeStatus(true, event.activeViewers);
              break;

            case "scenario:updated": {
              const incoming = event.scenario;
              queryClient.setQueryData<Scenario[]>(
                scenarioKeys.list(),
                (old) =>
                  old
                    ? old.map((s) =>
                        s.id === incoming.id && incoming.version >= s.version
                          ? incoming
                          : s
                      )
                    : [incoming]
              );
              queryClient.setQueryData<Scenario>(
                scenarioKeys.detail(incoming.id),
                (old) =>
                  !old || incoming.version >= old.version ? incoming : old
              );
              break;
            }

            case "scenario:created": {
              const incoming = event.scenario;
              queryClient.setQueryData<Scenario[]>(
                scenarioKeys.list(),
                (old) => {
                  if (!old) return [incoming];
                  if (old.some((s) => s.id === incoming.id)) return old;
                  return [...old, incoming];
                }
              );
              break;
            }

            case "scenario:deleted": {
              queryClient.setQueryData<Scenario[]>(
                scenarioKeys.list(),
                (old) =>
                  old ? old.filter((s) => s.id !== event.scenarioId) : old
              );
              break;
            }

            case "comment:created": {
              const incoming = event.comment;
              queryClient.setQueryData<ScenarioComment[]>(
                scenarioKeys.comments(incoming.scenarioId),
                (old) => {
                  if (!old) return [incoming];
                  if (old.some((c) => c.id === incoming.id)) return old;
                  return [incoming, ...old];
                }
              );
              break;
            }
          }
        } catch {
          // Ignore non-JSON keepalive frames
        }
      };

      source.onerror = () => {
        setRealtimeStatus(false, 1);
      };
    };

    connect();

    heartbeat = setInterval(() => {
      if (clientId) {
        fetch("/api/presence", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ clientId }),
        }).catch(() => {});
      }
    }, 25_000);

    return () => {
      if (heartbeat) clearInterval(heartbeat);
      source?.close();
    };
  }, [queryClient, setRealtimeStatus]);
}
