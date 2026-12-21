import crypto from "crypto";
import { getActiveViewerCount, subscribeRealtime } from "@/server/events";
import type { RealtimeEvent } from "@/types/scenario";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const clientId = crypto.randomBytes(6).toString("hex");
  const encoder = new TextEncoder();

  let cleanup: (() => void) | null = null;
  let keepAlive: ReturnType<typeof setInterval> | null = null;

  const stream = new ReadableStream({
    start(controller) {
      const send = (event: RealtimeEvent) => {
        try {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(event)}\n\n`)
          );
        } catch {
          // Stream closed
        }
      };

      cleanup = subscribeRealtime(clientId, send);

      send({
        type: "connected",
        clientId,
        activeViewers: getActiveViewerCount(),
      });

      keepAlive = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(`: keepalive\n\n`));
        } catch {
          if (keepAlive) clearInterval(keepAlive);
        }
      }, 20_000);

      request.signal.addEventListener("abort", () => {
        if (keepAlive) clearInterval(keepAlive);
        if (cleanup) cleanup();
        try {
          controller.close();
        } catch {
          // Already closed
        }
      });
    },
    cancel() {
      if (keepAlive) clearInterval(keepAlive);
      if (cleanup) cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
