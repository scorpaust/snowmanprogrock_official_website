import bcrypt from "bcryptjs";
import request from "supertest";
import { afterEach, beforeEach, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { createTestApp } from "../helpers/app";
import { TEST_PASSWORD } from "../helpers/password";

let app: any, pg: PGlite, chefe: any, ana: any;
const PASS = TEST_PASSWORD;
const base = { name: "Ana", email: "Ana@Exemplo.pt", message: "Olá, gostava de saber mais." };

beforeEach(async () => {
  ({ app, pg } = await createTestApp());
  const hash = await bcrypt.hash(PASS, 4);
  await pg.query("insert into users (username, email, password, role, is_active) values ('chefe','c@b.pt',$1,'admin',1)", [hash]);
  await pg.query("insert into user_profiles (id, email, password, name) values ('ana','ana@b.pt',$1,'Ana')", [hash]);
  await pg.query("insert into news (id, title, content) values ('n1','T','c'), ('n2','T','c')");
  chefe = request.agent(app);
  await chefe.post("/api/auth/login").send({ username: "chefe", password: PASS });
  ana = request.agent(app);
  await ana.post("/api/customer/login").send({ email: "ana@b.pt", password: PASS });
}, 60000);
afterEach(() => pg.close());

it.each([
  ["geral", {}],
  ["eventos", { eventDate: "2027-05-01", eventLocation: "Lisboa", expectedAttendees: "200" }],
  ["parc", { partnershipType: "Patrocínio", companyName: "Empresa" }],
  ["loja", { storeInquiryType: "Encomenda" }],
  ["imprensa", { outletName: "Jornal", deadline: "2027-01-10" }],
])("aceita o contacto %s e a equipa vê-o como recebido", async (type, extra) => {
  const res = await request(app).post("/api/contacts").send({ ...base, type, ...extra });
  expect(res.status).toBe(201);
  expect(res.body.ticketId).toMatch(new RegExp(`^${type}_[0-9A-F]{8}$`));
  expect(Object.keys(res.body)).toEqual(["ticketId"]);
  const list = (await chefe.get("/api/contacts")).body;
  expect(list[0]).toMatchObject({ type, status: "received", email: "ana@exemplo.pt", ...extra });
  expect((await chefe.get("/api/admin/stats")).body.contacts).toBe(1);
});

it.each([
  ["email inválido", { email: "nao-e-email" }],
  ["mensagem curta", { message: "curta" }],
  ["tipo desconhecido", { type: "spam" }],
  ["campo protegido", { status: "resolved" }],
])("recusa %s", async (_n, over) => {
  expect((await request(app).post("/api/contacts").send({ type: "geral", ...base, ...over })).status).toBe(400);
  expect((await pg.query("select 1 from contacts")).rows).toHaveLength(0);
});

it("só aceita os três estados", async () => {
  await request(app).post("/api/contacts").send({ type: "geral", ...base });
  const [c] = (await chefe.get("/api/contacts")).body;
  for (const s of ["pending", "resolved", "received"]) expect((await chefe.patch(`/api/contacts/${c.id}/status`).send({ status: s })).status).toBe(200);
  expect((await chefe.patch(`/api/contacts/${c.id}/status`).send({ status: "closed" })).status).toBe(400);
  await expect(pg.query("update contacts set status = 'new'")).rejects.toThrow();
});

it("o sexto contacto na mesma hora dá 429 e não é gravado", async () => {
  for (let i = 0; i < 5; i++) expect((await request(app).post("/api/contacts").send({ type: "geral", ...base })).status).toBe(201);
  expect((await request(app).post("/api/contacts").send({ type: "geral", ...base })).status).toBe(429);
  expect((await pg.query("select 1 from contacts")).rows).toHaveLength(5);
});

it("o público só vê comentários aprovados daquela notícia, sem identificadores", async () => {
  await pg.query(`insert into comments (id, user_id, user_profile_id, user_name, content_type, content_id, comment, is_approved) values
    ('c1','ana','ana','Ana','news','n1','aprovado em n1 ok',1),
    ('c2','ana','ana','Ana','news','n1','pendente em n1 ok',0),
    ('c3','ana','ana','Ana','news','n2','aprovado em n2 ok',1)`);
  const res = await request(app).get("/api/comments?contentType=news&contentId=n1");
  expect(res.body.map((c: any) => c.id)).toEqual(["c1"]);
  expect(res.text).not.toMatch(/userId|userProfileId|"ana"|isApproved/);
  expect((await request(app).get("/api/comments")).status).toBe(400);
  expect((await request(app).get("/api/comments/c2")).status).toBe(404);
  expect((await request(app).get("/api/admin/comments")).status).toBe(401);
  expect((await chefe.get("/api/admin/comments")).body).toHaveLength(3);
});

it("o 11.º comentário na mesma hora dá 429 e não é gravado", async () => {
  const send = () => ana.post("/api/comments").send({ contentType: "news", contentId: "n1", comment: "um comentário válido" });
  for (let i = 0; i < 10; i++) expect((await send()).status).toBe(201);
  expect((await send()).status).toBe(429);
  expect((await pg.query("select 1 from comments")).rows).toHaveLength(10);
});

it("recusa comentários sem sessão, curtos ou para conteúdo que não existe", async () => {
  expect((await request(app).post("/api/comments").send({ contentType: "news", contentId: "n1", comment: "sem sessão aqui" })).status).toBe(401);
  expect((await ana.post("/api/comments").send({ contentType: "news", contentId: "n1", comment: "curto" })).status).toBe(400);
  expect((await ana.post("/api/comments").send({ contentType: "news", contentId: "nada", comment: "não existe esta" })).status).toBe(404);
  expect((await ana.post("/api/comments").send({ contentType: "news", contentId: "n1", comment: "um bom comentário", isApproved: 1 })).body.isApproved).toBe(0);
});
