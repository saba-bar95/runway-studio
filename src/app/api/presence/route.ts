import { NextResponse } from "next/server";
import { z } from "zod";
import { touchPresence } from "@/server/events";

export const dynamic = "force-dynamic";

const PresenceSchema = z.object({
  clientId: z.string().min(1).max(64),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = PresenceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid clientId" }, { status: 400 });
    }
    const activeViewers = touchPresence(parsed.data.clientId);
    return NextResponse.json({ activeViewers });
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
}
