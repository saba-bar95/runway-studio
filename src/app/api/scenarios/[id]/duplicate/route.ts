import { NextResponse } from "next/server";
import { duplicateScenario } from "@/server/store";
import { broadcastRealtime } from "@/server/events";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const scenario = await duplicateScenario(id);
  if (!scenario) {
    return NextResponse.json({ error: "Scenario not found" }, { status: 404 });
  }
  broadcastRealtime({ type: "scenario:created", scenario });
  return NextResponse.json({ scenario }, { status: 201 });
}
