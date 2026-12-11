import { existsSync, readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
// @ts-expect-error script sem tipos
import { backup, decode, encode, restore } from "../../scripts/db-backup.mjs";
// @ts-expect-error script sem tipos
import { importDump } from "../../scripts/import-dump.mjs";
// @ts-expect-error script sem tipos
import { migrate } from "../../scripts/migrate.mjs";
import { createTestDb } from "../helpers/db";

let a: PGlite, b: PGlite;
const runner = (db: PGlite) => ({ exec: (t: string) => db.exec(t), query: (t: string, v?: unknown[]) => db.query(t, v) });
const fresh = async () => { const db = await createTestDb(); await migrate(runner(db)); return db; };
beforeEach(async () => { a = await fresh(); b = await fresh(); }, 120000);
afterEach(async () => { await a.close(); await b.close(); });

it("a cópia repõe tudo igual numa base nova, incluindo datas, listas e números grandes", async () => {
  await a.exec(`insert into categories (id, name, slug) values ('c','C','c');
    insert into products (id, name, description, price, type, category_id, stock, images) values ('p','CD "x"','linha 1\nlinha 2',1299,'physical','c',3,'{/objects/uploads/a,/objects/uploads/b}');
    insert into news (id, title, content, published_at, share_copy, share_image) values ('n','Olá','c','2025-08-22 20:00:00','{"pt":{"x":{"text":"Olá «aspas» 🎸","hashtags":["#Snowman"],"edited":true}}}','/objects/uploads/a');
    insert into shipping_rates values ('PT', 400);
    insert into media_files (id, kind, owner_type, size, parts, visibility, status) values ('00000000-0000-4000-8000-000000000001','video','import',5000000000,1193,'public','ready');`);
  const copy = decode(encode(await backup(a)));
  const counts = await restore(b, copy);
  expect(counts).toMatchObject({ categories: 1, products: 1, news: 1, shipping_rates: 1, media_files: 1 });
  for (const t of ["products", "news", "media_files", "shipping_rates"]) {
    expect((await b.query(`select * from ${t}`)).rows, t).toEqual((await a.query(`select * from ${t}`)).rows);
  }
});

it("não copia sessões nem contadores, e recusa repor numa base com dados", async () => {
  await a.exec(`insert into user_sessions (sid, sess, expire) values ('s','{}',now()); insert into categories (id, name, slug) values ('c','C','c');`);
  const copy = await backup(a);
  expect(copy.tables.user_sessions).toBeUndefined();
  await restore(b, copy);
  await expect(restore(b, copy)).rejects.toThrow("já tem dados");
  expect((await b.query("select count(*)::int n from categories")).rows[0]).toEqual({ n: 1 });
});

it("recusa repor numa base sem as migrações da cópia", async () => {
  const copy = await backup(a);
  copy.migrations.push("9999_futura");
  await expect(restore(b, copy)).rejects.toThrow("9999_futura");
});

describe.skipIf(!existsSync("backup_base_dados.sql"))("com os dados verdadeiros", () => {
  it("importar, copiar e repor dá as mesmas contagens", async () => {
    const imported = await importDump(a, readFileSync("backup_base_dados.sql", "utf8"));
    const counts = await restore(b, decode(encode(await backup(a))));
    for (const [t, n] of Object.entries(imported)) expect(counts[t], t).toBe(n);
  });
});
