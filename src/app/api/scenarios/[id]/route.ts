import { NextResponse } from "next/server";
import { UpdateScenarioInputSchema } from "@/types/scenario";
import {
  deleteScenario,
  getScenarioById,
  updateScenario,
} from "@/server/store";
import { broadcastRealtime } from "@/server/events";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const scenario = await getScenarioById(id);
  if (!scenario) {
    return NextResponse.json({ error: "Scenario not found" }, { status: 404 });
  }
  return NextResponse.json({ scenario });
}

export async function PATCH(request: Request, context: RouteContext) {
  const { id } = await context.params;
  try {
    const body = await request.json();
    const parsed = UpdateScenarioInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid update payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const scenario = await updateScenario(id, parsed.data);
    if (!scenario) {
      return NextResponse.json(
        { error: "Scenario not found" },
        { status: 404 }
      );
    }

    broadcastRealtime({ type: "scenario:updated", scenario });
    return NextResponse.json({ scenario });
  } catch {
    return NextResponse.json(
      { error: "Malformed JSON request" },
      { status: 400 }
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const deleted = await deleteScenario(id);
  if (!deleted) {
    return NextResponse.json(
      { error: "Cannot delete scenario (not found or last remaining)" },
      { status: 400 }
    );
  }
  broadcastRealtime({ type: "scenario:deleted", scenarioId: id });
  return NextResponse.json({ deletedId: id });
}
