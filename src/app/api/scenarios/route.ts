import { NextResponse } from "next/server";
import { CreateScenarioInputSchema } from "@/types/scenario";
import { createScenario, listScenarios } from "@/server/store";
import { broadcastRealtime } from "@/server/events";

export const dynamic = "force-dynamic";

export async function GET() {
  const scenarios = await listScenarios();
  return NextResponse.json({ scenarios });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = CreateScenarioInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid scenario payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const scenario = await createScenario(parsed.data);
    broadcastRealtime({ type: "scenario:created", scenario });
    return NextResponse.json({ scenario }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Malformed JSON request" },
      { status: 400 }
    );
  }
}
