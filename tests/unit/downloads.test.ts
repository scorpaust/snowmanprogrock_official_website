import { createHash } from "node:crypto";
import bcrypt from "bcryptjs";
import request from "supertest";
import { afterEach, beforeEach, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { createTestApp } from "../helpers/app";
import { TEST_PASSWORD } from "../helpers/password";

const PART = 4 * 1024 * 1024;
const PASS = TEST_PASSWORD;
const sha = (b: Buffer | string) => createHash("sha256").update(b).digest("hex");
let app: any, pg: PGlite, ana: any, rui: any, chefe: any, album: Buffer, path: string;
const blobs = new Map<string, ArrayBuffer>();

beforeEach(async () => {
  blobs.clear();
  ({ app, pg } = await createTestApp());
  const media = await import("../../server/media");
  media.setBlobStore({ set: async (k, d) => void blobs.set(k, d), get: async (k) => blobs.get(k) ?? null, delete: async (k) => void blobs.delete(k) });
  const hash = await bcrypt.hash(PASS, 4);
  await pg.query("insert into users (username, email, password, role, is_active) values ('chefe','c@b.pt',$1,'admin',1)", [hash]);
  await pg.query("insert into user_profiles (id, email, password, name) values ('ana','ana@b.pt',$1,'Ana'), ('rui','rui@b.pt',$1,'Rui')", [hash]);
  const enter = async (p: string, b: object) => { const a = request.agent(app); expect((await a.post(p).send({ ...b, password: PASS })).status).toBe(200); return a; };
  chefe = await enter("/api/auth/login", { username: "chefe" });
  ana = await enter("/api/customer/login", { email: "ana@b.pt" });
  rui = await enter("/api/customer/login", { email: "rui@b.pt" });

  // Um álbum de 21 MB, enviado pela equipa.
  album = Buffer.concat([Buffer.from("PK\x03\x04"), Buffer.alloc(21 * 1024 * 1024 - 4, 9)]);
  const s = (await chefe.post("/api/media/uploads").send({ kind: "digital", size: album.length })).body;
  for (let n = 0; n < s.parts; n++) {
    const body = album.subarray(n * PART, (n + 1) * PART);
    await chefe.put(`/api/media/uploads/${s.id}/parts/${n}`).set("Content-Type", "application/octet-stream").set("X-Part-Sha256", sha(body)).send(body);
  }
  path = (await chefe.post(`/api/media/uploads/${s.id}/complete`).send({})).body.path;
  await pg.query("insert into categories (id, name, slug) values ('c','C','c')");
  await pg.query(`insert into products (id, name, description, price, type, category_id, stock, digital_file_url) values ('ep','Inner Light (EP)','d',499,'digital','c',0,$1)`, [path]);
  await pg.exec(`insert into orders (id, order_number, user_id, customer_name, customer_email, total_amount, status) values
    ('o1','ORD-1','ana','Ana','ana@b.pt',499,'paid'), ('o2','ORD-2','ana','Ana','ana@b.pt',499,'pending');
    insert into order_items (id, order_id, product_id, product_name, quantity, price) values
    ('i1','o1','ep','Inner Light (EP)',1,499), ('i2','o2','ep','Inner Light (EP)',1,499)`);
}, 120000);
afterEach(() => pg.close());

const token = (who: any, item = "i1") => who.post(`/api/customer/downloads/${item}/generate-token`).send({});

it("quem pagou vê a compra e descarrega um ficheiro igual ao original", async () => {
  const list = (await ana.get("/api/customer/digital-purchases")).body;
  expect(list).toEqual([expect.objectContaining({ orderItemId: "i1", hasDigitalFile: true, totalDownloadsUsed: 0, maxDownloads: 5 })]);
  const t = (await token(ana)).body;
  const info = (await ana.get(`/api/downloads/${t.token}`)).body;
  expect(info).toMatchObject({ name: "Inner Light (EP).zip", mime: "application/zip", size: album.length, parts: 6 });
  const parts: Buffer[] = [];
  for (let n = 0; n < info.parts; n++) {
    const r = await ana.get(`/api/downloads/${t.token}/parts/${n}`).buffer(true).parse((res: any, cb: any) => {
      const chunks: Buffer[] = []; res.on("data", (c: Buffer) => chunks.push(c)); res.on("end", () => cb(null, Buffer.concat(chunks)));
    });
    expect(r.status).toBe(200);
    parts.push(r.body);
  }
  expect(sha(Buffer.concat(parts))).toBe(sha(album));
  expect(info.sha256).toBe(sha(parts.map((p) => sha(p)).join("")));
});

it("o endereço do ficheiro pago não abre, e outros clientes não descarregam", async () => {
  const { default: handler } = await import("../../netlify/functions/objects");
  expect((await handler(new Request(`https://x.pt${path}`))).status).toBe(404);
  const t = (await token(ana)).body.token;
  expect((await rui.get(`/api/downloads/${t}`)).status).toBe(404);
  expect((await rui.get(`/api/downloads/${t}/parts/0`)).status).toBe(404);
  expect((await request(app).get(`/api/downloads/${t}`)).status).toBe(401);
  expect((await token(rui)).status).toBe(404);
});

it("encomenda por pagar não dá download", async () => {
  expect((await token(ana, "i2")).status).toBe(404);
  for (const status of ["processing", "shipped", "completed"]) {
    await pg.query("update orders set status = $1 where id = 'o2'", [status]);
    expect((await token(ana, "i2")).status, status).toBe(200);
    await pg.query("update download_tokens set expires_at = now() - interval '1 minute'");
  }
});

it("retomar dentro de 2 horas não conta outra vez", async () => {
  const a = (await token(ana)).body;
  const b = (await token(ana)).body;
  expect(b.token).toBe(a.token);
  expect(b.downloadsRemaining).toBe(4);
  expect((await ana.get("/api/customer/digital-purchases")).body[0].totalDownloadsUsed).toBe(1);
});

it("pedidos ao mesmo tempo contam uma só vez", async () => {
  const all = await Promise.all(Array.from({ length: 6 }, () => token(ana)));
  expect(new Set(all.map((r) => r.body.token)).size).toBe(1);
  expect((await pg.query("select 1 from download_tokens")).rows).toHaveLength(1);
});

it("depois de 2 horas a autorização expira; ao 6.º download recusa com explicação", async () => {
  for (let i = 1; i <= 5; i++) {
    const t = (await token(ana)).body;
    expect(t.downloadsRemaining).toBe(5 - i);
    await pg.query("update download_tokens set expires_at = now() - interval '1 minute'");
    expect((await ana.get(`/api/downloads/${t.token}`)).status).toBe(410);
  }
  const sixth = await token(ana);
  expect(sixth.status).toBe(403);
  expect(sixth.body).toEqual({ error: "download_limit", downloadsUsed: 5, maxDownloads: 5 });
});

it("um produto sem ficheiro próprio não dá download", async () => {
  await pg.query("update products set digital_file_url = 'https://1drv.ms/x'");
  expect((await token(ana)).status).toBe(409);
  expect((await ana.get("/api/customer/digital-purchases")).body[0].hasDigitalFile).toBe(false);
});
