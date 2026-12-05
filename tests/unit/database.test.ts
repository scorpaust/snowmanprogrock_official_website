import { afterEach, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { createTestDb } from "../helpers/db";

let db: PGlite;
afterEach(() => db?.close());

it("a base de teste é Postgres e começa vazia", async () => {
  db = await createTestDb();
  const { rows } = await db.query<{ n: number }>(
    "select count(*)::int as n from information_schema.tables where table_schema = 'public'");
  expect(rows[0].n).toBe(0);
  const id = await db.query<{ id: string }>("select gen_random_uuid() as id");
  expect(id.rows[0].id).toHaveLength(36);
});
