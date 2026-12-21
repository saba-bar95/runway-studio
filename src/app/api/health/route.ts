import { NextResponse } from "next/server";
import { hasDatabaseUrl } from "@/db";
import { listScenarios } from "@/server/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const usingPostgres = hasDatabaseUrl();
  try {
    const scenarios = await listScenarios();
    return NextResponse.json({
      ok: true,
      storage: usingPostgres ? "neon-postgres" : "local-json",
      scenarioCount: scenarios.length,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        storage: usingPostgres ? "neon-postgres" : "local-json",
        error: err instanceof Error ? err.message : "Health check failed",
      },
      { status: 500 }
    );
  }
}
