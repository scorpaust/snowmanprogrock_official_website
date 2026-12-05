import { existsSync, readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { getTableConfig, PgTable } from "drizzle-orm/pg-core";
import * as schema from "../../shared/schema";
// @ts-expect-error script sem tipos
import { importDump, LOCKED_PASSWORD, parseDump, TABLES } from "../../scripts/import-dump.mjs";
import { createMigratedDb } from "../helpers/migrated-db";

let db: PGlite;
beforeEach(async () => { db = await createMigratedDb(); });
afterEach(() => db.close());

const block = (t: string, cols: string, rows: string[]) =>
  `COPY public.${t} (${cols}) FROM stdin;\n${rows.map((r) => r + "\n").join("")}\\.\n`;
const fixture = (over: Record<string, string> = {}) =>
  TABLES.map((t: string) => over[t] ?? block(t, "id", [])).join("\n") + block("seed_meta", "key, value", ["version\t2"]);
const count = async (t: string) =>
  (await db.query<{ n: number }>(`select count(*)::int n from "${t}"`)).rows[0].n;
const user = block("users", "id, username, password, email, is_active", ["u1\tana\tcifra\ta@b.pt\t1"]);

it("a migração tem as mesmas colunas que o código usa", async () => {
  for (const t of Object.values(schema).filter((v) => v instanceof PgTable)) {
    const { name, columns } = getTableConfig(t as PgTable);
    const { rows } = await db.query<{ column_name: string; is_nullable: string }>(
      "select column_name, is_nullable from information_schema.columns where table_name = $1", [name]);
    const inDb = rows.map((r) => `${r.column_name}:${r.is_nullable === "NO"}`).sort();
    expect(inDb, name).toEqual(columns.map((c) => `${c.name}:${c.notNull}`).sort());
  }
});

it("importa acentos, linhas novas e vazios, e bloqueia a conta antiga", async () => {
  const news = block("news", "id, title, content, title_en, images",
    ["n1\tOlá\tlinha 1\\nlinha 2\\\\fim\t\\N\t{/objects/uploads/x}"]);
  await importDump(db, fixture({ users: user, news }));
  const n = (await db.query<any>("select * from news")).rows[0];
  expect(n).toMatchObject({
    title: "Olá", content: "linha 1\nlinha 2\\fim", title_en: null, images: ["/objects/uploads/x"],
  });
  expect((await db.query<any>("select * from users")).rows[0]).toMatchObject({ password: LOCKED_PASSWORD, is_active: 0 });
});

it("um erro a meio não deixa nada gravado", async () => {
  const bad = block("products", "id, name, description, price, type, category_id",
    ["p1\tCD\td\t1\tphysical\tnao-existe"]);
  await expect(importDump(db, fixture({ users: user, products: bad }))).rejects.toThrow();
  expect(await count("users")).toBe(0);
});

it("recusa a segunda execução", async () => {
  await importDump(db, fixture({ users: user }));
  await expect(importDump(db, fixture({ users: user }))).rejects.toThrow("já tem dados");
  expect(await count("users")).toBe(1);
});

it("recusa um SQL cortado", () => {
  expect(() => parseDump("COPY public.users (id) FROM stdin;\nu1")).toThrow("acaba a meio");
});

// O SQL verdadeiro é privado: só corre no computador que o tem.
describe.skipIf(!existsSync("backup_base_dados.sql"))("SQL verdadeiro", () => {
  it("tem as contagens da spec", async () => {
    const counts = await importDump(db, readFileSync("backup_base_dados.sql", "utf8"));
    expect(counts).toEqual({
      users: 1, user_profiles: 0, categories: 2, products: 5, news: 3, events: 1, gallery: 13,
      biography: 1, band_members: 5, spotify_settings: 1, contacts: 1, orders: 0, order_items: 0,
      download_tokens: 0, comments: 0,
    });
    expect(await count("user_sessions")).toBe(0);
  });
});
