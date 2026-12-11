import { readFileSync } from "node:fs";
import request from "supertest";
import { afterAll, beforeAll, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { renderMeta, resolveMeta } from "../../client/src/lib/meta-html";
import { createTestApp } from "../helpers/app";

const SITE = "https://www.snowmanprogrock.com";
const html = readFileSync("client/index.html", "utf8");
const news = { id: "n1", title: "Novo álbum", titleEn: "New album", content: "Texto <b>com</b> \"aspas\" " + "x".repeat(300), images: ["/objects/uploads/02caf81e-a381-4e52-9190-cf0bb64156b7"] };
const PHOTO = (n: number) => `/objects/uploads/00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const prepared = {
  ...news, id: "n2",
  images: [PHOTO(1), PHOTO(2), PHOTO(3)], shareImage: PHOTO(3),
  shareCopy: {
    pt: { meta: { title: "Título para as redes", description: "Resumo chamativo em português" } },
    es: { meta: { title: "Título en español", description: "Resumen llamativo" } },
  },
};
const onlyVideo = { id: "n3", title: "Só vídeo", content: "c", images: [], videoUrls: ["https://youtu.be/UnXDFIrEAUQ"] };
const ITEMS: Record<string, object> = { "/api/news/n1": news, "/api/news/n2": prepared, "/api/news/n3": onlyVideo };
const fetchItem = async (path: string) => (ITEMS[path] as any) ?? null;
const meta = (path: string, search = "") => resolveMeta(path, SITE, fetchItem, search);
const tag = (h: string, key: string) => h.match(new RegExp(`<meta (?:name|property)="${key}" content="([^"]*)">`))?.[1];

it("uma notícia sai com o seu título, descrição curta e imagem", async () => {
  const h = renderMeta(html, await meta("/noticias/n1"));
  expect(h).toContain("<title>Novo álbum | Snowman</title>");
  expect(tag(h, "og:title")).toBe("Novo álbum | Snowman");
  expect(tag(h, "og:image")).toBe(`${SITE}/.netlify/images?url=%2Fobjects%2Fuploads%2F02caf81e-a381-4e52-9190-cf0bb64156b7&amp;w=1200&amp;h=630&amp;fit=cover&amp;fm=jpg`);
  expect(tag(h, "og:type")).toBe("article");
  const plain = tag(h, "description")!.replace(/&(lt|gt|quot|amp);/g, "_");
  expect(plain.length).toBeLessThanOrEqual(160);
  expect(tag(h, "description")).toContain("&lt;b&gt;com&lt;/b&gt; &quot;aspas&quot;");
  expect(h).toContain(`<link rel="canonical" href="${SITE}/noticias/n1">`);
});

it("a mesma notícia em inglês usa o texto inglês", async () => {
  const h = renderMeta(html, await meta("/news/n1"));
  expect(h).toMatch(/<html lang="en" class="dark"/);
  expect(tag(h, "og:title")).toBe("New album | Snowman");
  expect(tag(h, "og:locale")).toBe("en_US");
});

it("a pré-visualização usa os textos preparados e a foto escolhida, em 1200x630", async () => {
  const h = renderMeta(html, await meta("/noticias/n2"));
  expect(tag(h, "og:title")).toBe("Título para as redes | Snowman");
  expect(tag(h, "og:description")).toBe("Resumo chamativo em português");
  expect(tag(h, "og:image")).toContain(encodeURIComponent(PHOTO(3)));
  expect(tag(h, "og:image")).toContain("&amp;w=1200&amp;h=630&amp;fit=cover");
});

it("?lang=es escolhe o espanhol no caminho partilhado, sem mudar o endereço principal", async () => {
  const h = renderMeta(html, await meta("/noticias/n2", "?lang=es&utm_source=x"));
  expect(tag(h, "og:title")).toBe("Título en español | Snowman");
  expect(tag(h, "og:image:alt")).toBe("Título en español");
  expect(tag(h, "twitter:image:alt")).toBe("Título en español");
  expect(h.match(/og:image:alt/g)).toHaveLength(1);
  expect(tag(renderMeta(html, await meta("/banda")), "og:image:alt")).toBe("Snowman - Banda de Rock Progressivo de Portugal");
  expect(tag(h, "og:locale")).toBe("es_ES");
  expect(h).toContain(`<link rel="canonical" href="${SITE}/noticias/n2">`);
});

it("um lang inválido ou de outro caminho é ignorado", async () => {
  expect((await meta("/noticias/n2", "?lang=xx")).lang).toBe("pt");
  expect((await meta("/noticias/n2", "?lang=de")).lang).toBe("pt");
  expect((await meta("/news/n1", "?lang=pt")).lang).toBe("en");
});

it("uma notícia sem textos preparados usa o seu conteúdo, e uma só com vídeo usa a miniatura", async () => {
  expect((await meta("/noticias/n1", "?lang=es")).title).toBe("Novo álbum | Snowman");
  const v = await meta("/noticias/n3");
  expect(v.image).toBe(`${SITE}/.netlify/images?url=${encodeURIComponent("https://i.ytimg.com/vi/UnXDFIrEAUQ/hqdefault.jpg")}&w=1200&h=630&fit=cover&fm=jpg`);
  const none = await meta("/noticias/n3".replace("n3", "n1"));
  expect(none.image).toContain("/.netlify/images");
});

it("páginas e notícias que não existem dão 404 e não são indexadas", async () => {
  for (const path of ["/nao-existe", "/noticias/apagada"]) {
    const m = await meta(path);
    expect(m.status, path).toBe(404);
    expect(tag(renderMeta(html, m), "robots")).toBe("noindex");
  }
});

it("cada página tem título; /banda é português", async () => {
  expect((await meta("/banda")).title).toBe("A Banda | Snowman");
  expect((await meta("/galerie")).title).toBe("Galerie | Snowman");
  expect((await meta("/agb")).title).toBe("Verkaufsbedingungen | Snowman");
});

let pg: PGlite, app: any;
beforeAll(async () => {
  ({ app, pg } = await createTestApp());
  await pg.exec(`insert into news (id, title, content) values ('n9','T','c');
    insert into categories (id, name, slug) values ('c','C','c');
    insert into products (id, name, description, price, type, category_id, stock, is_active) values ('p1','CD','d',100,'physical','c',1,1), ('p2','Velho','d',100,'physical','c',1,0)`);
}, 60000);
afterAll(() => pg.close());

it("o mapa do site lista páginas, notícias e produtos à venda, sem páginas privadas", async () => {
  const res = await request(app).get("/sitemap.xml");
  expect(res.status).toBe(200);
  expect(res.type).toBe("application/xml");
  for (const p of ["/noticias/n9", "/news/n9", "/loja/produto/p1", "/shop/produkt/p1", "/privacidade", "/agb"]) {
    expect(res.text).toContain(`<loc>${SITE}${p}</loc>`);
  }
  expect(res.text).not.toMatch(/p2|checkout|cliente|account|auth/);
});

it("robots.txt aponta para o mapa e afasta o painel", () => {
  const robots = readFileSync("client/public/robots.txt", "utf8");
  expect(robots).toContain(`Sitemap: ${SITE}/sitemap.xml`);
  expect(robots).toContain("Disallow: /admin");
});
