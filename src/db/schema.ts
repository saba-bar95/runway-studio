import { integer, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import type {
  Assumptions,
  MonthOverride,
  ScenarioEvent,
} from "@/types/scenario";

export const scenariosTable = pgTable("scenarios", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  tag: text("tag").notNull(),
  description: text("description").notNull().default(""),
  assumptions: jsonb("assumptions").$type<Assumptions>().notNull(),
  events: jsonb("events").$type<ScenarioEvent[]>().notNull().default([]),
  overrides: jsonb("overrides")
    .$type<Record<string, MonthOverride>>()
    .notNull()
    .default({}),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  version: integer("version").notNull().default(1),
});

export const commentsTable = pgTable("comments", {
  id: text("id").primaryKey(),
  scenarioId: text("scenario_id")
    .notNull()
    .references(() => scenariosTable.id, { onDelete: "cascade" }),
  author: text("author").notNull(),
  metricTag: text("metric_tag"),
  body: text("body").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});
