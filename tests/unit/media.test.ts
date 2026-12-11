import { createHash } from "node:crypto";
import bcrypt from "bcryptjs";
import request from "supertest";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { createTestApp } from "../helpers/app";
import { TEST_PASSWORD } from "../helpers/password";

const PART = 4 * 1024 * 1024;
const PASS = TEST_PASSWORD;
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);
const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from("ftypisom")]);
const MP3 = Buffer.from("ID3\x04\x00");
const file = (head: Buffer, size: number) => Buffer.concat([head, Buffer.alloc(size - head.length, 7)]);
const sha = (b: Buffer) => createHash("sha256").update(b).digest("hex");

let app: any, pg: PGlite, media: typeof import("../../server/media");
let chefe: any, edi: any, ana: any, rui: any;
const blobs = new Map<string, ArrayBuffer>();

beforeEach(async () => {
  blobs.clear();
  ({ app, pg } = await createTestApp());
  media = await import("../../server/media");
  media.setBlobStore({
    set: async (k, d) => void blobs.set(k, d),
    get: async (k) => blobs.get(k) ?? null,
    delete: async (k) => void blobs.delete(k),
  });
  const hash = await bcrypt.hash(PASS, 4);
  await pg.query("insert into users (id, username, email, password, role, is_active) values ('chefe','chefe','c@b.pt',$1,'admin',1), ('edi','edi','e@b.pt',$1,'editor',1)", [hash]);
  await pg.query("insert into user_profiles (id, email, password, name) values ('ana','ana@b.pt',$1,'Ana'), ('rui','rui@b.pt',$1,'Rui')", [hash]);
  const enter = async (path: string, body: object) => {
    const agent = request.agent(app);
    expect((await agent.post(path).send({ ...body, password: PASS })).status).toBe(200);
    return agent;
  };
  chefe = await enter("/api/auth/login", { username: "chefe" });
  edi = await enter("/api/auth/login", { username: "edi" });
  ana = await enter("/api/customer/login", { email: "ana@b.pt" });
  rui = await enter("/api/customer/login", { email: "rui@b.pt" });
}, 60000);
afterEach(() => pg.close());

const start = (who: any, kind: string, size: number) => who.post("/api/media/uploads").send({ kind, size });
const part = (who: any, id: string, n: number, body: Buffer, hash = sha(body)) =>
  who.put(`/api/media/uploads/${id}/parts/${n}`).set("Content-Type", "application/octet-stream").set("X-Part-Sha256", hash).send(body);
async function upload(who: any, kind: string, data: Buffer) {
  const s = await start(who, kind, data.length);
  expect(s.status).toBe(201);
  for (let n = 0; n < s.body.parts; n++) expect((await part(who, s.body.id, n, data.subarray(n * PART, (n + 1) * PART))).status).toBe(204);
  const done = await who.post(`/api/media/uploads/${s.body.id}/complete`).send({});
  expect(done.status).toBe(200);
  return done.body;
}
async function serve(path: string, range?: string) {
  const { default: handler } = await import("../../netlify/functions/objects");
  return handler(new Request(`https://x.pt${path}`, { headers: range ? { range } : {} }));
}

it("envia e devolve uma foto igual, com o tipo certo", async () => {
  const photo = file(JPEG, 5 * 1024 * 1024);
  const { path, mime } = await upload(chefe, "image", photo);
  expect(path).toMatch(/^\/objects\/uploads\/[0-9a-f-]{36}$/);
  expect(mime).toBe("image/jpeg");
  const res = await serve(path);
  expect(res.status).toBe(200);
  expect(res.headers.get("content-type")).toBe("image/jpeg");
  expect(res.headers.get("x-content-type-options")).toBe("nosniff");
  expect(sha(Buffer.from(await res.arrayBuffer()))).toBe(sha(photo));
});

it("um vídeo de 50 MB entra e é servido por partes de até 4 MB", async () => {
  const video = file(MP4, 50 * 1024 * 1024);
  const { path } = await upload(edi, "video", video);
  const r = await serve(path, "bytes=30000000-");
  expect(r.status).toBe(206);
  const end = Math.min(50 * 1024 * 1024, (Math.floor(30000000 / PART) + 1) * PART) - 1;
  expect(r.headers.get("content-range")).toBe(`bytes 30000000-${end}/${video.length}`);
  expect(Buffer.from(await r.arrayBuffer()).equals(video.subarray(30000000, end + 1))).toBe(true);
  expect((await serve(path, "bytes=-10")).headers.get("content-range")).toBe(`bytes ${video.length - 10}-${video.length - 1}/${video.length}`);
  expect((await serve(path, `bytes=${video.length}-`)).status).toBe(416);
  expect((await serve(path)).status).toBe(416);
});

it.each([
  ["image", 20 * 1024 * 1024 + 1], ["video", 200 * 1024 * 1024 + 1], ["digital", 500 * 1024 * 1024 + 1],
])("recusa %s acima do limite", async (kind, size) => {
  expect((await start(chefe, kind, size)).status).toBe(413);
});

it.each([
  ["HTML", Buffer.from("<html><script>alert(1)</script>")],
  ["SVG", Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script/></svg>')],
  ["vídeo como imagem", MP4],
])("recusa %s enviado como imagem", async (_n, head) => {
  const s = await start(chefe, "image", 1024);
  expect((await part(chefe, s.body.id, 0, file(head, 1024))).status).toBe(415);
  expect((await chefe.post(`/api/media/uploads/${s.body.id}/complete`).send({})).status).toBe(409);
});

it("envio interrompido não fica disponível; retomar a parte resolve", async () => {
  const data = file(JPEG, PART + 100);
  const s = await start(chefe, "image", data.length);
  await part(chefe, s.body.id, 0, data.subarray(0, PART));
  expect((await chefe.post(`/api/media/uploads/${s.body.id}/complete`).send({})).status).toBe(409);
  expect((await serve(`/objects/uploads/${s.body.id}`)).status).toBe(404);
  // Parte estragada pelo caminho: recusada.
  const last = data.subarray(PART);
  expect((await part(chefe, s.body.id, 1, last, sha(Buffer.from("outra")))).status).toBe(400);
  expect((await part(chefe, s.body.id, 1, last.subarray(1))).status).toBe(400);
  expect((await part(chefe, s.body.id, 1, last)).status).toBe(204);
  expect((await chefe.post(`/api/media/uploads/${s.body.id}/complete`).send({})).status).toBe(200);
  expect((await part(chefe, s.body.id, 1, last)).status).toBe(409);
});

it("um envio de outra pessoa não se pode continuar", async () => {
  const s = await start(chefe, "image", 10);
  expect((await part(edi, s.body.id, 0, file(JPEG, 10))).status).toBe(404);
  expect((await part(ana, s.body.id, 0, file(JPEG, 10))).status).toBe(404);
  expect((await part(request(app), s.body.id, 0, file(JPEG, 10))).status).toBe(401);
});

it("cliente: só imagem de perfil até 5 MB, e só a sua", async () => {
  expect((await start(ana, "video", 100)).status).toBe(403);
  expect((await start(ana, "image", 100)).status).toBe(403);
  expect((await start(ana, "avatar", 5 * 1024 * 1024 + 1)).status).toBe(413);
  expect((await start(request(app), "avatar", 100)).status).toBe(401);
  const { path } = await upload(ana, "avatar", file(JPEG, 2000));
  expect((await rui.patch("/api/customer/profile").send({ avatar: path })).status).toBe(400);
  expect((await ana.patch("/api/customer/profile").send({ avatar: path })).status).toBe(200);
});

it("ficheiros pagos: só administradores enviam, e o endereço público dá 404", async () => {
  expect((await start(edi, "digital", 100)).status).toBe(403);
  const { path } = await upload(chefe, "digital", file(MP3, 3000));
  expect((await serve(path)).status).toBe(404);
  expect((await serve(path, "bytes=0-10")).status).toBe(404);
  const { rows } = await pg.query<any>("select visibility from media_files");
  expect(rows[0].visibility).toBe("private");
});

it("o produto só aceita um ficheiro pago enviado pela equipa", async () => {
  await pg.query("insert into categories (id, name, slug) values ('c','C','c')");
  const product = { name: "EP", description: "d", price: 499, type: "digital", categoryId: "c", stock: 0, isActive: 1, featured: 0, images: [] };
  const photo = await upload(chefe, "image", file(JPEG, 100));
  const avatar = await upload(ana, "avatar", file(JPEG, 100));
  const music = await upload(chefe, "digital", file(MP3, 100));
  for (const bad of [photo.path, avatar.path, "/objects/uploads/00000000-0000-4000-8000-000000000000"]) {
    expect((await chefe.post("/api/products").send({ ...product, digitalFileUrl: bad })).status).toBe(400);
  }
  expect((await chefe.post("/api/products").send({ ...product, digitalFileUrl: music.path })).status).toBe(201);
});

it("limpa envios com mais de um dia", async () => {
  const s = await start(chefe, "image", 10);
  await part(chefe, s.body.id, 0, file(JPEG, 10));
  await upload(chefe, "image", file(JPEG, 10));
  expect(await media.cleanupUploads()).toBe(0);
  await pg.query("update media_files set created_at = now() - interval '25 hours'");
  expect(await media.cleanupUploads()).toBe(1);
  expect(blobs.size).toBe(1);
});

it("a importação só aceita ficheiros antigos usados no conteúdo e com a chave certa", async () => {
  vi.stubEnv("SESSION_SECRET", "segredo-de-teste");
  const { importToken } = await import("../../server/routes/media");
  const id = "3f418012-4c9f-415a-a19d-d8324c79f10e";
  await pg.query(`insert into biography (content, band_image) values ('x', '/objects/uploads/${id}')`);
  const imp = (token: string, body: object) => request(app).post("/api/media/uploads").set("x-import-token", token).send(body);
  expect((await imp("errada", { kind: "image", size: 10, id })).status).toBe(401);
  expect((await imp(importToken(), { kind: "image", size: 10, id: "00000000-0000-4000-8000-000000000000" })).status).toBe(404);
  const s = await imp(importToken(), { kind: "image", size: 10, id });
  expect(s.body.id).toBe(id);
  const body = file(JPEG, 10);
  await request(app).put(`/api/media/uploads/${id}/parts/0`).set("x-import-token", importToken())
    .set("Content-Type", "application/octet-stream").set("X-Part-Sha256", sha(body)).send(body);
  expect((await request(app).post(`/api/media/uploads/${id}/complete`).set("x-import-token", importToken()).send({})).status).toBe(200);
  expect((await serve(`/objects/uploads/${id}`)).status).toBe(200);
});

it("sem configuração usa o armazém de teste; produção tem de o pedir", () => {
  vi.stubEnv("MEDIA_STORE", "");
  expect(media.mediaStoreName()).toBe("media-preview");
  vi.stubEnv("MEDIA_STORE", "media");
  expect(media.mediaStoreName()).toBe("media");
  vi.unstubAllEnvs();
});

it("a cópia de segurança lê todos os ficheiros, incluindo os pagos, só com a chave certa", async () => {
  vi.stubEnv("SESSION_SECRET", "segredo-de-teste");
  const { backupToken } = await import("../../server/routes/media");
  // @ts-expect-error script sem tipos
  const { fileChecksum } = await import("../../scripts/media-backup.mjs");
  const music = file(MP3, PART + 500);
  const { path } = await upload(chefe, "digital", music);
  const id = path.split("/").pop();
  expect((await request(app).get("/api/media/backup")).status).toBe(404);
  expect((await request(app).get("/api/media/backup").set("x-backup-token", "errada")).status).toBe(404);
  const list = (await request(app).get("/api/media/backup").set("x-backup-token", backupToken())).body;
  expect(list).toEqual([expect.objectContaining({ id, visibility: "private", parts: 2 })]);
  const parts = [];
  for (let n = 0; n < 2; n++) {
    const r = await request(app).get(`/api/media/backup/${id}/parts/${n}`).set("x-backup-token", backupToken())
      .buffer(true).parse((res: any, cb: any) => { const c: Buffer[] = []; res.on("data", (d: Buffer) => c.push(d)); res.on("end", () => cb(null, Buffer.concat(c))); });
    parts.push(r.body);
  }
  const copy = Buffer.concat(parts);
  expect(copy.equals(music)).toBe(true);
  expect(fileChecksum(copy)).toBe(list[0].sha256);
});
