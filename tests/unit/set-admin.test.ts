import bcrypt from "bcryptjs";
import { afterEach, beforeEach, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
// @ts-expect-error script sem tipos
import { setAdmin } from "../../scripts/set-admin.mjs";
import { createMigratedDb } from "../helpers/migrated-db";
import { TEST_PASSWORD } from "../helpers/password";

let db: PGlite;
beforeEach(async () => { db = await createMigratedDb(); });
afterEach(() => db.close());
const admin = { username: "ana", email: "ana@exemplo.pt", password: TEST_PASSWORD };

it("cria a conta e a palavra-passe funciona", async () => {
  expect(await setAdmin(db, admin)).toBe("criado");
  const { rows } = await db.query<any>("select * from users");
  expect(rows[0]).toMatchObject({ role: "admin", is_active: 1 });
  expect(await bcrypt.compare(admin.password, rows[0].password)).toBe(true);
});

it("ativa uma conta importada e fecha as sessões dela", async () => {
  await db.query("insert into users (id, username, email, password, is_active) values ('u1', 'ana', 'x@y.pt', '!', 0)");
  await db.query(`insert into user_sessions (sid, sess, expire) values ('s1', '{"userId":"u1"}', now()), ('s2', '{"userId":"u2"}', now())`);
  expect(await setAdmin(db, admin)).toBe("atualizado");
  expect((await db.query<any>("select id, is_active from users")).rows).toEqual([{ id: "u1", is_active: 1 }]);
  expect((await db.query<any>("select sid from user_sessions")).rows).toEqual([{ sid: "s2" }]);
});

it("recusa palavra-passe curta", async () => {
  await expect(setAdmin(db, { ...admin, password: "curta" })).rejects.toThrow("12 caracteres");
});
