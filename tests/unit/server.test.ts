import bcrypt from "bcryptjs";
import request from "supertest";
import Stripe from "stripe";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { parse } from "node:url";
import { readFileSync } from "node:fs";
import { createTestApp } from "../helpers/app";
import { TEST_PASSWORD } from "../helpers/password";

let app: any, pg: PGlite, createApp: any;
beforeAll(async () => { ({ app, pg, createApp } = await createTestApp()); }, 120000);
afterAll(() => pg.close());
afterEach(() => { vi.unstubAllEnvs(); vi.stubEnv("SESSION_SECRET", "segredo-de-teste"); });

const call = async (rawUrl: string, over: Record<string, unknown> = {}) => {
  vi.stubEnv("SESSION_SECRET", "segredo-de-teste");
  const { handler } = await import("../../netlify/functions/api");
  return (await (handler as any)({
    httpMethod: "GET", path: parse(rawUrl).pathname, rawUrl, headers: {}, multiValueHeaders: {},
    queryStringParameters: {}, body: null, isBase64Encoded: false, ...over,
  }, {})) as any;
};

it("rota de API inexistente devolve 404 em JSON", async () => {
  const res = await request(app).get("/api/nao-existe");
  expect(res.status).toBe(404);
  expect(res.body).toEqual({ error: "Not found" });
});

it("as notícias abrem sem Stripe configurado", async () => {
  vi.stubEnv("STRIPE_SECRET_KEY", "");
  await pg.query("insert into news (id, title, content) values ('n1', 'Olá', 'texto')");
  const res = await request(app).get("/api/news");
  expect(res.status).toBe(200);
  expect(res.body[0].title).toBe("Olá");
});

it.each(["news", "events", "gallery", "band-members", "categories", "products"])(
  "/api/%s continua a responder", async (path) => {
    const res = await request(app).get(`/api/${path}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

it.each(["contacts", "admin/stats", "admin/users", "admin/orders"])("/api/%s exige entrada", async (path) => {
  expect((await request(app).get(`/api/${path}`)).status).toBe(401);
});

it("a função do Netlify responde no endereço original e no reescrito", async () => {
  for (const url of ["https://x.netlify.app/api/news", "https://x.netlify.app/.netlify/functions/api/news"]) {
    const res = await call(url);
    expect(res.statusCode, url).toBe(200);
    expect(JSON.parse(res.body)[0].title).toBe("Olá");
  }
  expect((await call("https://x.netlify.app/api/nada")).statusCode).toBe(404);
});

it("o aviso do Stripe chega com o corpo original, mesmo em base64", async () => {
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_x");
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_teste");
  const body = '{ "id":"evt_1",  "object":"event", "type":"ping", "data":{"object":{}} }';
  const signature = new Stripe("sk_test_x").webhooks.generateTestHeaderString({ payload: body, secret: "whsec_teste" });
  const send = (text: string) => call("https://x.netlify.app/api/stripe-webhook", {
    httpMethod: "POST", headers: { "content-type": "application/json", "stripe-signature": signature },
    body: Buffer.from(text).toString("base64"), isBase64Encoded: true,
  });
  expect((await send(body)).statusCode).toBe(200);
  expect((await send(body.replace("ping", "pong"))).statusCode).toBe(400);
});

it("as páginas diretas vão para o site e a API não", () => {
  const toml = readFileSync("netlify.toml", "utf8").replace(/\r\n/g, "\n");
  const order = [...toml.matchAll(/from = "(.+)"\n\s+to = "(.+)"/g)].map((m) => m.slice(1, 3).join(" -> "));
  expect(order).toEqual([
    "/sitemap.xml -> /.netlify/functions/api/sitemap.xml",
    "/api/* -> /.netlify/functions/api/:splat",
    "/* -> /index.html",
  ]);
});

it("arrancar duas vezes não altera nenhuma tabela", async () => {
  const snapshot = async () => {
    const { rows } = await pg.query<{ t: string }>("select table_name t from information_schema.tables where table_schema='public' order by 1");
    const out: Record<string, unknown> = {};
    // As tentativas falhadas são contadas de propósito.
    for (const { t } of rows) if (t !== "rate_limits") out[t] = (await pg.query(`select * from "${t}"`)).rows;
    return JSON.stringify(out);
  };
  vi.stubEnv("SESSION_SECRET", "segredo-de-teste");
  const before = await snapshot();
  for (let i = 0; i < 2; i++) {
    const again = createApp({ production: false });
    expect((await request(again).post("/api/auth/login").send({ username: "admin", password: "errada" })).status).toBe(401);
  }
  expect(await snapshot()).toBe(before);
});

it("a conta importada não entra; a conta nova entra", async () => {
  await pg.query("insert into users (id, username, email, password, role, is_active) values ('velho','admin','a@b.pt','!','admin',0)");
  const old = ["snowman", "2024"].join("");
  expect((await request(app).post("/api/auth/login").send({ username: "admin", password: old })).status).toBe(401);
  await pg.query("insert into users (username, email, password, role, is_active) values ('nova','n@b.pt',$1,'admin',1)", [await bcrypt.hash(TEST_PASSWORD, 4)]);
  const agent = request.agent(app);
  expect((await agent.post("/api/auth/login").send({ username: "nova", password: TEST_PASSWORD })).status).toBe(200);
  expect((await agent.get("/api/admin/stats")).status).toBe(200);
  expect((await request(app).post("/api/auth/setup").send({ username: "x", password: "y", email: "z@z.pt" })).status).toBe(404);
});
