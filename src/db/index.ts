import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import { drizzle, type NeonHttpDatabase } from "drizzle-orm/neon-http";
import * as schema from "@/db/schema";

let _sql: NeonQueryFunction<false, false> | null = null;
let _db: NeonHttpDatabase<typeof schema> | null = null;
let _schemaReadyPromise: Promise<void> | null = null;

export function hasDatabaseUrl(): boolean {
  return Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim());
}

export function getSql(): NeonQueryFunction<false, false> | null {
  if (!hasDatabaseUrl()) return null;
  if (!_sql) {
    _sql = neon(process.env.DATABASE_URL!);
  }
  return _sql;
}

export function getDb(): NeonHttpDatabase<typeof schema> | null {
  const sql = getSql();
  if (!sql) return null;
  if (!_db) {
    _db = drizzle(sql, { schema });
  }
  return _db;
}

/**
 * Ensures tables exist idempotently once per serverless cold start.
 * Allows zero-downtime first boot even before running drizzle-kit push.
 */
export async function ensurePostgresSchema(): Promise<void> {
  const sql = getSql();
  if (!sql) return;

  if (!_schemaReadyPromise) {
    _schemaReadyPromise = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS scenarios (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          tag TEXT NOT NULL,
          description TEXT NOT NULL DEFAULT '',
          assumptions JSONB NOT NULL,
          events JSONB NOT NULL DEFAULT '[]'::jsonb,
          overrides JSONB NOT NULL DEFAULT '{}'::jsonb,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          version INTEGER NOT NULL DEFAULT 1
        )
      `;
      await sql`
        CREATE TABLE IF NOT EXISTS comments (
          id TEXT PRIMARY KEY,
          scenario_id TEXT NOT NULL REFERENCES scenarios(id) ON DELETE CASCADE,
          author TEXT NOT NULL,
          metric_tag TEXT,
          body TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
    })().catch((err) => {
      _schemaReadyPromise = null;
      throw err;
    });
  }

  await _schemaReadyPromise;
}
