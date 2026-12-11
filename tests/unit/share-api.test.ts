import bcrypt from "bcryptjs";
import request from "supertest";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { createTestApp } from "../helpers/app";
import { TEST_PASSWORD } from "../helpers/password";

const PHOTO = (n: number) => `/objects/uploads/00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
let app: any, pg: PGlite, chefe: any;
let setShareAiClient: typeof import("../../server/share-ai").setShareAiClient;

beforeAll(async () => {
  ({ app, pg } = await createTestApp());
  ({ setShareAiClient } = await import("../../server/share-ai"));
  const hash = await bcrypt.hash(TEST_PASSWORD, 4);
  await pg.query("insert into users (username, email, password, role, is_active) values ('chefe','c@b.pt',$1,'admin',1)", [hash]);
  chefe = request.agent(app);
  expect((await chefe.post("/api/auth/login").send({ username: "chefe", password: TEST_PASSWORD })).status).toBe(200);
}, 120000);
afterAll(() => pg.close());
beforeEach(async () => {
  await pg.exec("delete from news");
});

const create = (body: object) => chefe.post("/api/news").send({ title: "Novo álbum", content: "Sai hoje.", ...body });

it("a API pública devolve os textos de partilha guardados, ou os de recurso", async () => {
  const id = (await create({})).body.id;
  const all = (await request(app).get("/api/news")).body;
  expect(Object.keys(all[0].shareCopy).sort()).toEqual(["de", "en", "es", "fr", "pt"]);
  expect(all[0].shareCopy.pt.fallback).toBe(true);
  expect(all[0].shareCopy.pt.meta.title).toBe("Novo álbum");

  const saved = { ...all[0].shareCopy.pt, fallback: false, meta: { title: "Título preparado", description: "Resumo chamativo" } };
  await pg.query("update news set share_copy = $1 where id = $2", [JSON.stringify({ pt: saved }), id]);
  const one = (await request(app).get(`/api/news/${id}`)).body;
  expect(one.shareCopy.pt.meta.title).toBe("Título preparado");
  expect(one.shareCopy.en.fallback).toBe(true);
});

it("os textos de partilha não se mudam pelas rotas normais da notícia", async () => {
  const id = (await create({ shareCopy: { pt: "x" } })).body.id;
  await chefe.patch(`/api/news/${id}`).send({ shareCopy: { pt: "x" } });
  expect((await pg.query<any>("select share_copy from news")).rows[0].share_copy).toBeNull();
});

it("a foto de partilha tem de ser uma das fotos da notícia", async () => {
  expect((await create({ images: [PHOTO(1)], shareImage: PHOTO(2) })).status).toBe(400);
  const id = (await create({ images: [PHOTO(1), PHOTO(2), PHOTO(3)], shareImage: PHOTO(3) })).body.id;
  expect((await chefe.patch(`/api/news/${id}`).send({ shareImage: PHOTO(9) })).status).toBe(400);
  expect((await chefe.patch(`/api/news/${id}`).send({ shareImage: PHOTO(2) })).body.shareImage).toBe(PHOTO(2));
});

it("se a foto escolhida sai da notícia, a escolha é apagada", async () => {
  const id = (await create({ images: [PHOTO(1), PHOTO(2)], shareImage: PHOTO(2) })).body.id;
  const res = await chefe.patch(`/api/news/${id}`).send({ images: [PHOTO(1)] });
  expect(res.status).toBe(200);
  expect(res.body.shareImage).toBeNull();
});

it("sem sessão não se cria nem altera", async () => {
  expect((await request(app).post("/api/news").send({ title: "x", content: "y" })).status).toBe(401);
});

describe("geração e edição dos textos", () => {
  const answer = {
    facebook: { text: "Texto do Facebook gerado.", hashtags: ["#Snowman"] },
    x: { text: "Texto do X gerado.", hashtags: ["#Snowman"] },
    instagram: { text: "Texto do Instagram gerado.", hashtags: ["#Snowman"] },
    linkedin: { text: "Texto do LinkedIn gerado.", hashtags: ["#Snowman"] },
    meta: { title: "Título gerado", description: "Resumo gerado" },
  };
  let parse: ReturnType<typeof vi.fn>;
  beforeEach(async () => {
    parse = vi.fn(async () => ({ stop_reason: "end_turn", parsed_output: answer }));
    setShareAiClient({ beta: { messages: { parse } } } as any);
    await pg.exec("delete from rate_limits");
  });
  afterEach(() => setShareAiClient(null));
  const gen = (id: string, lang = "pt", q = "") => chefe.post(`/api/admin/news/${id}/share-copy/${lang}${q}`);

  it("sem sessão é recusado e nada vai à IA", async () => {
    const id = (await create({})).body.id;
    expect((await request(app).post(`/api/admin/news/${id}/share-copy/pt`)).status).toBe(401);
    expect((await request(app).put(`/api/admin/news/${id}/share-copy`).send({ lang: "pt" })).status).toBe(401);
    expect(parse).not.toHaveBeenCalled();
  });

  it("gera e guarda um idioma, e a API pública passa a mostrá-lo", async () => {
    const id = (await create({})).body.id;
    const res = await gen(id, "en");
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ lang: "en", fallback: false, copy: { meta: { title: "Título gerado" } } });
    const pub = (await request(app).get(`/api/news/${id}`)).body.shareCopy;
    expect(pub.en.x.text).toBe("Texto do X gerado.");
    expect(pub.pt.fallback).toBe(true);
    expect((await gen(id, "it")).status).toBe(400);
  });

  it("não volta a gerar se o título e o conteúdo não mudaram, nem quando só mudam as imagens", async () => {
    const id = (await create({})).body.id;
    await gen(id);
    await chefe.patch(`/api/news/${id}`).send({ images: [PHOTO(1)] });
    expect((await gen(id)).body.skipped).toBe(true);
    expect(parse).toHaveBeenCalledTimes(1);
    await chefe.patch(`/api/news/${id}`).send({ title: "Título novo" });
    expect((await gen(id)).body.skipped).toBeUndefined();
    expect((await gen(id, "pt", "?force=1")).body.skipped).toBeUndefined();
    expect(parse).toHaveBeenCalledTimes(3);
  });

  it("a edição manual é validada pelo limite e mantém-se numa nova geração", async () => {
    const id = (await create({})).body.id;
    await gen(id);
    const over = await chefe.put(`/api/news/${id}`.replace("/api/news", "/api/admin/news") + "/share-copy")
      .send({ lang: "pt", posts: { x: { text: "a".repeat(260), hashtags: [] } } });
    expect(over.status).toBe(400);
    expect(over.body).toMatchObject({ error: "over_limit", platform: "x" });
    const ok = await chefe.put(`/api/admin/news/${id}/share-copy`).send({ lang: "pt", posts: { x: { text: "Escrito à mão", hashtags: ["snow man", "#Snowman"] } } });
    expect(ok.status).toBe(200);
    expect(ok.body.copy.x).toEqual({ text: "Escrito à mão", hashtags: ["#snowman"], edited: true });
    const again = await gen(id, "pt", "?force=1");
    expect(again.body.copy.x.text).toBe("Escrito à mão");
    expect(again.body.copy.facebook.text).toBe("Texto do Facebook gerado.");
  });

  it("depois de 30 gerações numa hora recusa com 429", async () => {
    const id = (await create({})).body.id;
    for (let i = 0; i < 30; i++) expect((await gen(id, "pt", "?force=1")).status).toBe(200);
    const res = await gen(id, "pt", "?force=1");
    expect(res.status).toBe(429);
    expect(res.body.message).toContain("30");
    expect(parse).toHaveBeenCalledTimes(30);
  }, 60000);

  it("com a IA em baixo grava os textos de recurso e avisa", async () => {
    const id = (await create({})).body.id;
    parse.mockRejectedValue(new Error("rede"));
    const res = await gen(id);
    expect(res.body).toMatchObject({ fallback: true, copy: { fallback: true } });
  });
});

describe("comando das notícias antigas", () => {
  it("preenche as notícias sem textos e não mexe nas que já tinham", async () => {
    const parse = vi.fn(async () => ({
      stop_reason: "end_turn",
      parsed_output: {
        facebook: { text: "Gerado", hashtags: [] }, x: { text: "Gerado", hashtags: [] }, instagram: { text: "Gerado", hashtags: [] },
        linkedin: { text: "Gerado", hashtags: [] }, meta: { title: "Gerado", description: "Gerado" },
      },
    }));
    setShareAiClient({ beta: { messages: { parse } } } as any);
    const { generateMissingShareCopy } = await import("../../server/share-generate");
    const antiga = (await create({ title: "Antiga" })).body.id;
    const feita = (await create({ title: "Já feita" })).body.id;
    const { fallbackLangCopy, SHARE_LANGS } = await import("@shared/share");
    const done = Object.fromEntries(SHARE_LANGS.map((l) => [l, { ...fallbackLangCopy({ id: feita, title: "Já feita", content: "x" }, l), fallback: false, meta: { title: "Manual", description: "Manual" } }]));
    await pg.query("update news set share_copy = $1 where id = $2", [JSON.stringify(done), feita]);

    const summary = await generateMissingShareCopy();
    expect(summary).toEqual({ news: 2, generated: 5, fallback: 0, kept: 5 });
    const rows = Object.fromEntries((await pg.query<any>("select id, share_copy from news")).rows.map((r) => [r.id, r.share_copy]));
    expect(Object.keys(rows[antiga]).sort()).toEqual(["de", "en", "es", "fr", "pt"]);
    expect(rows[antiga].de.meta.title).toBe("Gerado");
    expect(rows[feita]).toEqual(done);
    expect(await generateMissingShareCopy()).toMatchObject({ generated: 0, kept: 10 });
    expect(parse).toHaveBeenCalledTimes(5);
    setShareAiClient(null);
  });
});
