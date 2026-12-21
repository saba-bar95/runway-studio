import { afterEach, describe, expect, it } from "vitest";
import { promises as fs } from "fs";
import os from "os";
import path from "path";
import {
  createComment,
  createScenario,
  deleteScenario,
  duplicateScenario,
  getScenarioById,
  listComments,
  listScenarios,
  updateScenario,
} from "@/server/store";

const tempFiles: string[] = [];

function makeTempPath(): string {
  const file = path.join(
    os.tmpdir(),
    `runway-studio-test-${Date.now()}-${Math.random().toString(16).slice(2)}.json`
  );
  tempFiles.push(file);
  return file;
}

afterEach(async () => {
  await Promise.all(
    tempFiles.splice(0).map((f) => fs.unlink(f).catch(() => {}))
  );
});

describe("server store CRUD", () => {
  it("seeds initial scenarios and supports create, update, duplicate, delete, and comments", async () => {
    const dbFile = makeTempPath();

    const initial = await listScenarios(dbFile);
    expect(initial.length).toBe(3);

    const created = await createScenario(
      {
        name: "Board Pitch Case",
        tag: "custom",
        description: "Test scenario",
        assumptions: initial[0].assumptions,
        events: [],
        overrides: {},
      },
      dbFile
    );
    expect(created.version).toBe(1);

    const fetched = await getScenarioById(created.id, dbFile);
    expect(fetched?.name).toBe("Board Pitch Case");

    const updated = await updateScenario(
      created.id,
      { assumptions: { monthlyGrowthPct: 16.5 } },
      dbFile
    );
    expect(updated?.version).toBe(2);
    expect(updated?.assumptions.monthlyGrowthPct).toBe(16.5);

    const dup = await duplicateScenario(created.id, dbFile);
    expect(dup?.name).toContain("(Copy)");

    const comment = await createComment(
      created.id,
      { author: "Saba", metricTag: "Growth", body: "Aligned with pipeline" },
      dbFile
    );
    expect(comment?.body).toBe("Aligned with pipeline");

    const comments = await listComments(created.id, dbFile);
    expect(comments).toHaveLength(1);

    const deleted = await deleteScenario(created.id, dbFile);
    expect(deleted).toBe(true);
    expect(await getScenarioById(created.id, dbFile)).toBeNull();
  });

  it("refuses to delete the last remaining scenario", async () => {
    const dbFile = makeTempPath();
    const scenarios = await listScenarios(dbFile);
    expect(await deleteScenario(scenarios[0].id, dbFile)).toBe(true);
    expect(await deleteScenario(scenarios[1].id, dbFile)).toBe(true);
    expect(await deleteScenario(scenarios[2].id, dbFile)).toBe(false);
  });
});
