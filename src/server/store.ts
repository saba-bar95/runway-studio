import { promises as fs } from "fs";
import path from "path";
import crypto from "crypto";
import { asc, desc, eq } from "drizzle-orm";
import { ensurePostgresSchema, getDb } from "@/db";
import { commentsTable, scenariosTable } from "@/db/schema";
import type {
  CreateCommentInput,
  CreateScenarioInput,
  Scenario,
  ScenarioComment,
  UpdateScenarioInput,
} from "@/types/scenario";
import { createSeedData } from "@/server/seed";

export interface StoreState {
  scenarios: Scenario[];
  comments: ScenarioComment[];
}

const DEFAULT_DATA_FILE = path.join(
  process.cwd(),
  ".data",
  "runway-studio.json"
);

const globalForStore = globalThis as unknown as {
  __runwayMemoryState?: StoreState;
  __runwaySeedPromise?: Promise<void>;
};

function getDataFilePath(customPath?: string): string {
  return customPath ?? process.env.RUNWAY_DATA_FILE ?? DEFAULT_DATA_FILE;
}

function shouldUsePostgres(customPath?: string): boolean {
  return !customPath && Boolean(getDb());
}

function mapDbScenario(row: typeof scenariosTable.$inferSelect): Scenario {
  return {
    id: row.id,
    name: row.name,
    tag: row.tag as Scenario["tag"],
    description: row.description,
    assumptions: row.assumptions,
    events: row.events ?? [],
    overrides: row.overrides ?? {},
    updatedAt: row.updatedAt.toISOString(),
    version: row.version,
  };
}

function mapDbComment(row: typeof commentsTable.$inferSelect): ScenarioComment {
  return {
    id: row.id,
    scenarioId: row.scenarioId,
    author: row.author,
    metricTag: row.metricTag ?? undefined,
    body: row.body,
    createdAt: row.createdAt.toISOString(),
  };
}

async function ensurePostgresSeeded(): Promise<void> {
  const db = getDb();
  if (!db) return;

  await ensurePostgresSchema();

  if (!globalForStore.__runwaySeedPromise) {
    globalForStore.__runwaySeedPromise = (async () => {
      const existing = await db
        .select({ id: scenariosTable.id })
        .from(scenariosTable)
        .limit(1);

      if (existing.length > 0) return;

      const seed = createSeedData();
      for (const s of seed.scenarios) {
        await db
          .insert(scenariosTable)
          .values({
            id: s.id,
            name: s.name,
            tag: s.tag,
            description: s.description,
            assumptions: s.assumptions,
            events: s.events,
            overrides: s.overrides,
            updatedAt: new Date(s.updatedAt),
            version: s.version,
          })
          .onConflictDoNothing();
      }
      for (const c of seed.comments) {
        await db
          .insert(commentsTable)
          .values({
            id: c.id,
            scenarioId: c.scenarioId,
            author: c.author,
            metricTag: c.metricTag ?? null,
            body: c.body,
            createdAt: new Date(c.createdAt),
          })
          .onConflictDoNothing();
      }
    })().catch((err) => {
      globalForStore.__runwaySeedPromise = undefined;
      throw err;
    });
  }

  await globalForStore.__runwaySeedPromise;
}

async function readLocalState(customPath?: string): Promise<StoreState> {
  const filePath = getDataFilePath(customPath);

  try {
    const raw = await fs.readFile(filePath, "utf8");
    const parsed = JSON.parse(raw) as StoreState;
    if (Array.isArray(parsed.scenarios) && Array.isArray(parsed.comments)) {
      globalForStore.__runwayMemoryState = parsed;
      return parsed;
    }
  } catch {
    // Fall through to memory cache or seed
  }

  if (!customPath && globalForStore.__runwayMemoryState) {
    return globalForStore.__runwayMemoryState;
  }

  const seeded = createSeedData();
  await writeLocalState(seeded, customPath);
  return seeded;
}

async function writeLocalState(
  state: StoreState,
  customPath?: string
): Promise<void> {
  if (!customPath) {
    globalForStore.__runwayMemoryState = state;
  }
  const filePath = getDataFilePath(customPath);
  try {
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, JSON.stringify(state, null, 2), "utf8");
  } catch {
    // Graceful fallback to in-memory state on read-only serverless filesystems
  }
}

export async function listScenarios(customPath?: string): Promise<Scenario[]> {
  if (shouldUsePostgres(customPath)) {
    const db = getDb()!;
    await ensurePostgresSeeded();
    const rows = await db
      .select()
      .from(scenariosTable)
      .orderBy(asc(scenariosTable.id));
    // Keep base-case first for consistent UX
    return rows
      .map(mapDbScenario)
      .sort((a, b) => (a.tag === "base" ? -1 : b.tag === "base" ? 1 : 0));
  }

  const state = await readLocalState(customPath);
  return state.scenarios;
}

export async function getScenarioById(
  id: string,
  customPath?: string
): Promise<Scenario | null> {
  if (shouldUsePostgres(customPath)) {
    const db = getDb()!;
    await ensurePostgresSeeded();
    const rows = await db
      .select()
      .from(scenariosTable)
      .where(eq(scenariosTable.id, id))
      .limit(1);
    return rows[0] ? mapDbScenario(rows[0]) : null;
  }

  const state = await readLocalState(customPath);
  return state.scenarios.find((s) => s.id === id) ?? null;
}

export async function createScenario(
  input: CreateScenarioInput,
  customPath?: string
): Promise<Scenario> {
  const slug = input.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 30);
  const id = `${slug || "scenario"}-${crypto.randomBytes(3).toString("hex")}`;
  const now = new Date();

  const created: Scenario = {
    id,
    name: input.name,
    tag: input.tag,
    description: input.description,
    assumptions: input.assumptions,
    events: input.events,
    overrides: input.overrides,
    updatedAt: now.toISOString(),
    version: 1,
  };

  if (shouldUsePostgres(customPath)) {
    const db = getDb()!;
    await ensurePostgresSeeded();
    await db.insert(scenariosTable).values({
      id: created.id,
      name: created.name,
      tag: created.tag,
      description: created.description,
      assumptions: created.assumptions,
      events: created.events,
      overrides: created.overrides,
      updatedAt: now,
      version: 1,
    });
    return created;
  }

  const state = await readLocalState(customPath);
  state.scenarios.push(created);
  await writeLocalState(state, customPath);
  return created;
}

export async function updateScenario(
  id: string,
  patch: UpdateScenarioInput,
  customPath?: string
): Promise<Scenario | null> {
  if (shouldUsePostgres(customPath)) {
    const db = getDb()!;
    await ensurePostgresSeeded();
    const current = await getScenarioById(id);
    if (!current) return null;

    const now = new Date();
    const updated: Scenario = {
      ...current,
      name: patch.name ?? current.name,
      tag: patch.tag ?? current.tag,
      description: patch.description ?? current.description,
      assumptions: patch.assumptions
        ? { ...current.assumptions, ...patch.assumptions }
        : current.assumptions,
      events: patch.events ?? current.events,
      overrides: patch.overrides ?? current.overrides,
      updatedAt: now.toISOString(),
      version: current.version + 1,
    };

    await db
      .update(scenariosTable)
      .set({
        name: updated.name,
        tag: updated.tag,
        description: updated.description,
        assumptions: updated.assumptions,
        events: updated.events,
        overrides: updated.overrides,
        updatedAt: now,
        version: updated.version,
      })
      .where(eq(scenariosTable.id, id));

    return updated;
  }

  const state = await readLocalState(customPath);
  const idx = state.scenarios.findIndex((s) => s.id === id);
  if (idx === -1) return null;

  const current = state.scenarios[idx];
  const updated: Scenario = {
    ...current,
    name: patch.name ?? current.name,
    tag: patch.tag ?? current.tag,
    description: patch.description ?? current.description,
    assumptions: patch.assumptions
      ? { ...current.assumptions, ...patch.assumptions }
      : current.assumptions,
    events: patch.events ?? current.events,
    overrides: patch.overrides ?? current.overrides,
    updatedAt: new Date().toISOString(),
    version: current.version + 1,
  };

  state.scenarios[idx] = updated;
  await writeLocalState(state, customPath);
  return updated;
}

export async function duplicateScenario(
  id: string,
  customPath?: string
): Promise<Scenario | null> {
  const original = await getScenarioById(id, customPath);
  if (!original) return null;

  return createScenario(
    {
      name: `${original.name} (Copy)`,
      tag: "custom",
      description: original.description,
      assumptions: { ...original.assumptions },
      events: original.events.map((e) => ({
        ...e,
        id: `ev-${crypto.randomBytes(3).toString("hex")}`,
      })),
      overrides: JSON.parse(JSON.stringify(original.overrides)),
    },
    customPath
  );
}

export async function deleteScenario(
  id: string,
  customPath?: string
): Promise<boolean> {
  if (shouldUsePostgres(customPath)) {
    const db = getDb()!;
    await ensurePostgresSeeded();
    const all = await db
      .select({ id: scenariosTable.id })
      .from(scenariosTable);
    if (all.length <= 1) return false;
    if (!all.some((r) => r.id === id)) return false;

    await db.delete(scenariosTable).where(eq(scenariosTable.id, id));
    return true;
  }

  const state = await readLocalState(customPath);
  if (state.scenarios.length <= 1) {
    return false;
  }
  const before = state.scenarios.length;
  state.scenarios = state.scenarios.filter((s) => s.id !== id);
  if (state.scenarios.length === before) return false;
  state.comments = state.comments.filter((c) => c.scenarioId !== id);
  await writeLocalState(state, customPath);
  return true;
}

export async function listComments(
  scenarioId: string,
  customPath?: string
): Promise<ScenarioComment[]> {
  if (shouldUsePostgres(customPath)) {
    const db = getDb()!;
    await ensurePostgresSeeded();
    const rows = await db
      .select()
      .from(commentsTable)
      .where(eq(commentsTable.scenarioId, scenarioId))
      .orderBy(desc(commentsTable.createdAt));
    return rows.map(mapDbComment);
  }

  const state = await readLocalState(customPath);
  return state.comments.filter((c) => c.scenarioId === scenarioId);
}

export async function createComment(
  scenarioId: string,
  input: CreateCommentInput,
  customPath?: string
): Promise<ScenarioComment | null> {
  const now = new Date();

  if (shouldUsePostgres(customPath)) {
    const db = getDb()!;
    await ensurePostgresSeeded();
    const exists = await getScenarioById(scenarioId);
    if (!exists) return null;

    const comment: ScenarioComment = {
      id: `cmt-${crypto.randomBytes(4).toString("hex")}`,
      scenarioId,
      author: input.author,
      metricTag: input.metricTag || undefined,
      body: input.body,
      createdAt: now.toISOString(),
    };

    await db.insert(commentsTable).values({
      id: comment.id,
      scenarioId: comment.scenarioId,
      author: comment.author,
      metricTag: comment.metricTag ?? null,
      body: comment.body,
      createdAt: now,
    });
    return comment;
  }

  const state = await readLocalState(customPath);
  const exists = state.scenarios.some((s) => s.id === scenarioId);
  if (!exists) return null;

  const comment: ScenarioComment = {
    id: `cmt-${crypto.randomBytes(4).toString("hex")}`,
    scenarioId,
    author: input.author,
    metricTag: input.metricTag || undefined,
    body: input.body,
    createdAt: now.toISOString(),
  };

  state.comments.unshift(comment);
  await writeLocalState(state, customPath);
  return comment;
}

export async function resetStore(customPath?: string): Promise<StoreState> {
  const seeded = createSeedData();
  await writeLocalState(seeded, customPath);
  return seeded;
}
