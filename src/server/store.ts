import { promises as fs } from "fs";
import path from "path";
import crypto from "crypto";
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
};

function getDataFilePath(customPath?: string): string {
  return customPath ?? process.env.RUNWAY_DATA_FILE ?? DEFAULT_DATA_FILE;
}

async function readState(customPath?: string): Promise<StoreState> {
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
  await writeState(seeded, customPath);
  return seeded;
}

async function writeState(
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
  const state = await readState(customPath);
  return state.scenarios;
}

export async function getScenarioById(
  id: string,
  customPath?: string
): Promise<Scenario | null> {
  const state = await readState(customPath);
  return state.scenarios.find((s) => s.id === id) ?? null;
}

export async function createScenario(
  input: CreateScenarioInput,
  customPath?: string
): Promise<Scenario> {
  const state = await readState(customPath);
  const slug = input.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 30);
  const id = `${slug || "scenario"}-${crypto.randomBytes(3).toString("hex")}`;

  const created: Scenario = {
    id,
    name: input.name,
    tag: input.tag,
    description: input.description,
    assumptions: input.assumptions,
    events: input.events,
    overrides: input.overrides,
    updatedAt: new Date().toISOString(),
    version: 1,
  };

  state.scenarios.push(created);
  await writeState(state, customPath);
  return created;
}

export async function updateScenario(
  id: string,
  patch: UpdateScenarioInput,
  customPath?: string
): Promise<Scenario | null> {
  const state = await readState(customPath);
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
  await writeState(state, customPath);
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
  const state = await readState(customPath);
  if (state.scenarios.length <= 1) {
    return false;
  }
  const before = state.scenarios.length;
  state.scenarios = state.scenarios.filter((s) => s.id !== id);
  if (state.scenarios.length === before) return false;
  state.comments = state.comments.filter((c) => c.scenarioId !== id);
  await writeState(state, customPath);
  return true;
}

export async function listComments(
  scenarioId: string,
  customPath?: string
): Promise<ScenarioComment[]> {
  const state = await readState(customPath);
  return state.comments.filter((c) => c.scenarioId === scenarioId);
}

export async function createComment(
  scenarioId: string,
  input: CreateCommentInput,
  customPath?: string
): Promise<ScenarioComment | null> {
  const state = await readState(customPath);
  const exists = state.scenarios.some((s) => s.id === scenarioId);
  if (!exists) return null;

  const comment: ScenarioComment = {
    id: `cmt-${crypto.randomBytes(4).toString("hex")}`,
    scenarioId,
    author: input.author,
    metricTag: input.metricTag || undefined,
    body: input.body,
    createdAt: new Date().toISOString(),
  };

  state.comments.unshift(comment);
  await writeState(state, customPath);
  return comment;
}

export async function resetStore(customPath?: string): Promise<StoreState> {
  const seeded = createSeedData();
  await writeState(seeded, customPath);
  return seeded;
}
