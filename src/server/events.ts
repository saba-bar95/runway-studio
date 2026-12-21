import type { RealtimeEvent } from "@/types/scenario";

type Subscriber = (event: RealtimeEvent) => void;

interface RealtimeHub {
  subscribers: Map<string, Subscriber>;
  presence: Map<string, number>; // clientId -> lastSeenMs
}

const globalForHub = globalThis as unknown as {
  __runwayRealtimeHub?: RealtimeHub;
};

const hub: RealtimeHub =
  globalForHub.__runwayRealtimeHub ??
  (globalForHub.__runwayRealtimeHub = {
    subscribers: new Map(),
    presence: new Map(),
  });

const PRESENCE_TTL_MS = 45_000;

function prunePresence(): void {
  const cutoff = Date.now() - PRESENCE_TTL_MS;
  for (const [id, ts] of hub.presence.entries()) {
    if (ts < cutoff) {
      hub.presence.delete(id);
    }
  }
}

export function getActiveViewerCount(): number {
  prunePresence();
  return Math.max(hub.subscribers.size, hub.presence.size, 1);
}

export function subscribeRealtime(
  clientId: string,
  listener: Subscriber
): () => void {
  hub.subscribers.set(clientId, listener);
  hub.presence.set(clientId, Date.now());
  broadcastRealtime({
    type: "presence:updated",
    activeViewers: getActiveViewerCount(),
  });

  return () => {
    hub.subscribers.delete(clientId);
    hub.presence.delete(clientId);
    broadcastRealtime({
      type: "presence:updated",
      activeViewers: getActiveViewerCount(),
    });
  };
}

export function touchPresence(clientId: string): number {
  hub.presence.set(clientId, Date.now());
  const count = getActiveViewerCount();
  broadcastRealtime({
    type: "presence:updated",
    activeViewers: count,
  });
  return count;
}

export function broadcastRealtime(event: RealtimeEvent): void {
  for (const listener of hub.subscribers.values()) {
    try {
      listener(event);
    } catch {
      // Ignore closed stream errors
    }
  }
}
