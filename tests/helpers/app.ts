import { drizzle } from "drizzle-orm/pglite";
import type { PGlite } from "@electric-sql/pglite";
import { vi } from "vitest";
import * as schema from "../../shared/schema";
import { createMigratedDb } from "./migrated-db";

// Monta o servidor verdadeiro sobre uma base de teste.
export async function createTestApp() {
  const pg: PGlite = await createMigratedDb();
  const pool = { query: (text: string, values?: unknown[]) => pg.query(text, values) };
  vi.resetModules();
  vi.doMock("../../server/db", () => ({ db: drizzle(pg, { schema }), pool }));
  vi.stubEnv("SESSION_SECRET", "segredo-de-teste");
  const { createApp } = await import("../../server/app");
  return { app: createApp({ production: false }), pg, createApp };
}
