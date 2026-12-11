import bcrypt from "bcryptjs";
import request from "supertest";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { createTestApp } from "../helpers/app";
import { TEST_PASSWORD } from "../helpers/password";

let app: any, pg: PGlite;
const PASS = TEST_PASSWORD;
let hash: string;

beforeEach(async () => {
  hash ??= await bcrypt.hash(PASS, 4);
  ({ app, pg } = await createTestApp());
  for (const [id, role] of [["chefe", "admin"], ["edi", "editor"]]) {
    await pg.query("insert into users (id, username, email, password, role, is_active) values ($1,$2,$3,$4,$5,1)",
      [id, id, `${id}@b.pt`, hash, role]);
  }
  await pg.query("insert into user_profiles (id, email, password, name) values ('c1','cli@b.pt',$1,'Cliente')", [hash]);
}, 60000);
afterEach(async () => { vi.restoreAllMocks(); await pg.close(); });

const login = async (username: string) => {
  const agent = request.agent(app);
  expect((await agent.post("/api/auth/login").send({ username, password: PASS })).status).toBe(200);
  return agent;
};

it("uma conta desativada perde o acesso no pedido seguinte", async () => {
  const edi = await login("edi");
  expect((await edi.get("/api/contacts")).status).toBe(200);
  const chefe = await login("chefe");
  expect((await chefe.patch("/api/admin/users/edi").send({ isActive: 0 })).status).toBe(200);
  expect((await edi.get("/api/contacts")).status).toBe(401);
  expect((await edi.get("/api/auth/me")).status).toBe(401);
});

it.each([
  ["post", "/api/products"], ["patch", "/api/products/x"], ["delete", "/api/products/x"],
  ["get", "/api/admin/orders"], ["patch", "/api/admin/orders/x/status"], ["patch", "/api/admin/orders/x/notes"],
  ["patch", "/api/comments/x"], ["delete", "/api/comments/x"],
  ["get", "/api/admin/users"], ["post", "/api/admin/users"],
] as const)("um editor recebe 403 em %s %s", async (method, path) => {
  const edi = await login("edi");
  expect((await (edi as any)[method](path).send({})).status).toBe(403);
});

it("protege o último administrador ativo", async () => {
  const chefe = await login("chefe");
  expect((await chefe.patch("/api/admin/users/chefe").send({ isActive: 0 })).status).toBe(409);
  expect((await chefe.delete("/api/admin/users/chefe")).status).toBe(400);
  const { rows } = await pg.query<any>("select role, is_active from users where id='chefe'");
  expect(rows[0]).toEqual({ role: "admin", is_active: 1 });
  // Com um segundo administrador, já é possível.
  expect((await chefe.patch("/api/admin/users/edi").send({ role: "admin" })).status).toBe(200);
  expect((await chefe.patch("/api/admin/users/chefe").send({ isActive: 0 })).status).toBe(200);
});

it("não envia nem regista palavras-passe ou emails", async () => {
  const lines: string[] = [];
  for (const m of ["log", "error", "warn"] as const) vi.spyOn(console, m).mockImplementation((...a) => { lines.push(a.map(String).join(" ")); });
  const chefe = await login("chefe");
  const bodies = [
    (await chefe.get("/api/admin/users")).text,
    (await chefe.post("/api/admin/users").send({ username: "novo", email: "novo@b.pt", password: PASS, role: "editor" })).text,
    (await chefe.patch("/api/admin/users/edi").send({ password: PASS })).text,
    (await request(app).post("/api/customer/login").send({ email: "cli@b.pt", password: PASS })).text,
  ];
  for (const b of bodies) expect(b).not.toMatch(/password|\$2[aby]\$/);
  expect(bodies[0]).toContain("edi@b.pt");
  expect(lines.join("\n")).not.toMatch(/@b\.pt|\$2[aby]\$|uma-frase/);
});

it.each([["/api/auth/login", { username: "chefe", password: PASS }, "/api/auth/logout", "/api/auth/me"],
  ["/api/customer/login", { email: "CLI@b.pt", password: PASS }, "/api/customer/logout", "/api/customer/me"]])(
  "sair em %s invalida o cookie antigo", async (enter, creds, leave, me) => {
    const res = await request(app).post(enter).send(creds);
    const cookie = res.headers["set-cookie"][0].split(";")[0];
    expect((await request(app).get(me).set("Cookie", cookie)).status).toBe(200);
    expect((await request(app).post(leave).set("Cookie", cookie)).status).toBe(200);
    expect((await request(app).get(me).set("Cookie", cookie)).status).toBe(401);
  });

it("ao fim de 10 falhas recebe 429, mesmo com a palavra-passe certa", async () => {
  for (let i = 0; i < 10; i++) {
    expect((await request(app).post("/api/auth/login").send({ username: "chefe", password: "x" })).status).toBe(401);
  }
  expect((await request(app).post("/api/auth/login").send({ username: "chefe", password: PASS })).status).toBe(429);
  expect((await request(app).post("/api/customer/login").send({ email: "cli@b.pt", password: PASS })).status).toBe(429);
  await pg.query("update rate_limits set resets_at = now() - interval '1 second'");
  expect((await request(app).post("/api/auth/login").send({ username: "chefe", password: PASS })).status).toBe(200);
});

it("entradas certas não gastam o limite, e não guarda o endereço IP", async () => {
  for (let i = 0; i < 12; i++) await login("chefe");
  const { rows } = await pg.query<any>("select key, hits from rate_limits");
  expect(rows).toHaveLength(1);
  expect(rows[0].key).toMatch(/^[0-9a-f]{64}$/);
  expect(rows[0].hits).toBe(0);
});

it("recusa alterações vindas de outro site", async () => {
  const send = (h: Record<string, string>) => request(app).post("/api/contacts").set(h).send({});
  expect((await send({ Origin: "https://mau.exemplo" })).status).toBe(403);
  expect((await send({ Origin: "null" })).status).toBe(403);
  expect((await send({ "Sec-Fetch-Site": "cross-site" })).status).toBe(403);
  expect((await send({ Host: "site.pt", Origin: "https://site.pt" })).status).toBe(400);
  expect((await request(app).get("/api/news").set("Origin", "https://mau.exemplo")).status).toBe(200);
  expect((await request(app).post("/api/stripe-webhook").set("Origin", "https://mau.exemplo")).status).toBe(400);
});

it("valida o registo e não deixa escolher campos protegidos", async () => {
  const reg = (b: object) => request(app).post("/api/customer/register").send(b);
  expect((await reg({ email: "mau", password: PASS, name: "Ana" })).status).toBe(400);
  expect((await reg({ email: "a@b.pt", password: "curta", name: "Ana" })).status).toBe(400);
  expect((await reg({ email: { x: 1 }, password: PASS, name: "Ana" })).status).toBe(400);
  expect((await reg({ email: "Ana@B.pt", password: PASS, name: "Ana", totalComments: 999 })).status).toBe(201);
  const { rows } = await pg.query<any>("select email, total_comments from user_profiles where name='Ana'");
  expect(rows).toEqual([{ email: "ana@b.pt", total_comments: 0 }]);
  expect((await reg({ email: "ANA@b.pt", password: PASS, name: "Ana" })).status).toBe(400);
});

it("um cliente desativado perde o acesso", async () => {
  const agent = request.agent(app);
  await agent.post("/api/customer/login").send({ email: "cli@b.pt", password: PASS });
  expect((await agent.get("/api/customer/orders")).status).toBe(200);
  await pg.query("update user_profiles set is_active = 0");
  expect((await agent.get("/api/customer/orders")).status).toBe(401);
});

it("um editor não vê o endereço do ficheiro pago", async () => {
  await pg.query("insert into categories (id, name, slug) values ('c','C','c')");
  await pg.query("insert into products (id, name, description, price, type, category_id, digital_file_url) values ('p','P','d',1,'digital','c','/objects/uploads/x')");
  expect((await (await login("edi")).get("/api/products/p")).body.digitalFileUrl).toBeUndefined();
  expect((await (await login("chefe")).get("/api/products/p")).body.digitalFileUrl).toBe("/objects/uploads/x");
});
