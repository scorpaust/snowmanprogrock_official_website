import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
// @ts-expect-error script sem tipos
import { migrate } from "../../scripts/migrate.mjs";
import { createTestDb } from "../helpers/db";

let db: PGlite, dir: string;
const run = () => migrate({ exec: (t: string) => db.exec(t), query: (t: string, v?: unknown[]) => db.query(t, v) }, dir);
const write = (name: string, sql: string) => {
  mkdirSync(path.join(dir, name), { recursive: true });
  writeFileSync(path.join(dir, name, "migration.sql"), sql);
};
const tables = async () => (await db.query<{ t: string }>(
  "select table_name t from information_schema.tables where table_schema = 'public' order by 1")).rows.map((r) => r.t);

beforeEach(async () => {
  db = await createTestDb();
  dir = mkdtempSync(path.join(tmpdir(), "migrations-"));
  write("0001_a", "create table a (id int);");
});
afterEach(async () => { await db.close(); rmSync(dir, { recursive: true }); });

it("aplica cada migração uma só vez", async () => {
  expect(await run()).toEqual(["0001_a"]);
  expect(await run()).toEqual([]);
  write("0002_b", "create table b (id int);");
  expect(await run()).toEqual(["0002_b"]);
});

it("um erro não deixa nada a meio", async () => {
  write("0002_b", "create table b (id int); insert into nao_existe values (1);");
  await expect(run()).rejects.toThrow();
  expect(await tables()).toEqual([]);
});

it("recusa uma migração alterada depois de aplicada", async () => {
  await run();
  write("0001_a", "create table a (id bigint);");
  await expect(run()).rejects.toThrow("mudou depois de aplicada");
});
