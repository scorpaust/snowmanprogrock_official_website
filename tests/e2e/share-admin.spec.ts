import { readFileSync } from "node:fs";
import { unzipSync } from "fflate";
import { expect, test, type Page } from "@playwright/test";
import { fallbackLangCopy, type ShareLang } from "../../shared/share";

const PHOTO = (n: number) => `/objects/uploads/00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

function jpegSize(buf: Uint8Array) {
  const b = Buffer.from(buf);
  let i = 2;
  while (i < b.length) {
    const marker = b[i + 1];
    if (marker >= 0xc0 && marker <= 0xc3) return { height: b.readUInt16BE(i + 5), width: b.readUInt16BE(i + 7) };
    i += 2 + b.readUInt16BE(i + 2);
  }
  throw new Error("JPEG sem tamanho");
}

type Item = Record<string, any>;
type Api = { news: Item[]; generated: string[]; puts: any[]; patches: any[]; fallbackLangs: ShareLang[] };

async function setup(page: Page, news: Item[], opts: { fallbackLangs?: ShareLang[] } = {}): Promise<Api> {
  const api: Api = { news, generated: [], puts: [], patches: [], fallbackLangs: opts.fallbackLangs ?? [] };
  await page.addInitScript(() => {
    (window as any).__copied = [];
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: (t: string) => ((window as any).__copied.push(t), Promise.resolve()) } });
  });
  await page.route("**/objects/**", (r) => r.fulfill({ status: 404 }));
  await page.route("**/api/**", async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname;
    if (path === "/api/auth/me") return route.fulfill({ json: { id: "1", username: "ana", role: "admin" } });
    if (path === "/api/news" && req.method() === "GET") return route.fulfill({ json: api.news });
    if (path === "/api/news" && req.method() === "POST") {
      const item = { id: `n${api.news.length + 1}`, publishedAt: "2026-12-11T10:00:00Z", featured: 0, shareCopy: null, ...req.postDataJSON() };
      api.news.push(item);
      return route.fulfill({ status: 201, json: item });
    }
    const patch = path.match(/^\/api\/news\/([^/]+)$/);
    if (patch && req.method() === "PATCH") {
      const item = api.news.find((n) => n.id === patch[1])!;
      api.patches.push(req.postDataJSON());
      Object.assign(item, req.postDataJSON());
      return route.fulfill({ json: item });
    }
    const gen = path.match(/^\/api\/admin\/news\/([^/]+)\/share-copy\/([a-z]{2})$/);
    if (gen) {
      const [, id, lang] = gen as [string, string, ShareLang];
      api.generated.push(lang);
      const item = api.news.find((n) => n.id === id)!;
      const fallback = api.fallbackLangs.includes(lang);
      const copy = fallback ? fallbackLangCopy(item as any, lang) : { ...fallbackLangCopy(item as any, lang), fallback: false, x: { text: `Texto gerado ${lang}`, hashtags: ["#Snowman"], edited: false } };
      item.shareCopy = { ...(item.shareCopy ?? {}), [lang]: copy };
      await new Promise((r) => setTimeout(r, 150));
      return route.fulfill({ json: { lang, copy, fallback, reason: fallback ? "no_key" : undefined } });
    }
    const put = path.match(/^\/api\/admin\/news\/([^/]+)\/share-copy$/);
    if (put) {
      const body = req.postDataJSON();
      api.puts.push(body);
      const item = api.news.find((n) => n.id === put[1])!;
      const copy = item.shareCopy?.[body.lang] ?? fallbackLangCopy(item as any, body.lang);
      for (const [p, v] of Object.entries<any>(body.posts)) copy[p] = { ...v, edited: true };
      item.shareCopy = { ...(item.shareCopy ?? {}), [body.lang]: copy };
      return route.fulfill({ json: { lang: body.lang, copy } });
    }
    return route.fulfill({ json: [] });
  });
  await page.goto("/admin/noticias");
  return api;
}

const existing = (over: Item = {}): Item => ({
  id: "a1", title: "Concerto em Almada", content: "Sábado há concerto no Cine Incrível.", images: [], videoUrls: [],
  publishedAt: "2026-12-01T10:00:00Z", featured: 0, shareCopy: null, shareImage: null, ...over,
});

test("uma notícia nova gera os 5 idiomas com progresso e mostra o kit preenchido", async ({ page }) => {
  const api = await setup(page, [], { fallbackLangs: ["de"] });
  await page.getByTestId("button-create-news").click();
  await page.locator("input[name=title]").fill("Novo álbum");
  await page.locator("textarea[name=content]").fill("Sai hoje o álbum Inner Light.");
  await page.locator("button[type=submit]").click();
  await expect(page.getByTestId("share-progress")).toBeVisible();
  await expect(page.getByTestId("share-fallback")).toContainText("Alemão (a IA não está configurada)");
  expect(api.generated.sort()).toEqual(["de", "en", "es", "fr", "pt"]);
  await expect(page.getByTestId("kit-pt-x").getByRole("textbox", { name: "Texto para X" })).toHaveValue("Texto gerado pt");
  await page.getByTestId("kit-tab-de").click();
  await expect(page.getByTestId("kit-simple-de")).toBeVisible();
});

test("mudar só as imagens não gera textos; mudar o título gera", async ({ page }) => {
  const api = await setup(page, [existing({ images: [PHOTO(1)] })]);
  await page.getByTestId("button-edit-a1").click();
  await page.getByTestId("button-share-image-0").click();
  await page.locator("button[type=submit]").click();
  await expect(page.getByText("Notícia atualizada").first()).toBeVisible();
  await expect(page.getByTestId("share-kit")).toHaveCount(0);
  expect(api.generated).toEqual([]);
  expect(api.patches[0].shareImage).toBe(PHOTO(1));

  await page.getByTestId("button-edit-a1").click();
  await page.locator("input[name=title]").fill("Concerto esgotado");
  await page.locator("button[type=submit]").click();
  await expect(page.getByTestId("share-kit")).toBeVisible();
  await expect.poll(() => api.generated.length).toBe(5);
});

test("a foto escolhida aparece no kit, e retirá-la limpa a escolha", async ({ page }) => {
  const api = await setup(page, [existing({ images: [PHOTO(1), PHOTO(2), PHOTO(3)] })]);
  await page.getByTestId("button-edit-a1").click();
  await page.getByTestId("button-share-image-2").click();
  await expect(page.getByTestId("button-share-image-2")).toHaveAttribute("aria-pressed", "true");
  await page.locator("button[type=submit]").click();
  await expect(page.getByText("Notícia atualizada").first()).toBeVisible();
  await page.getByTestId("button-share-kit-a1").click();
  await expect(page.getByTestId("kit-share-image")).toHaveAttribute("src", PHOTO(3));
  await page.keyboard.press("Escape");

  await page.getByTestId("button-edit-a1").click();
  await page.getByTestId("button-remove-image-2").click({ force: true });
  await page.locator("button[type=submit]").click();
  await expect.poll(() => api.patches.at(-1)?.shareImage).toBeNull();
});

test("editar acima do limite bloqueia a gravação; um texto válido grava-se como editado", async ({ page }) => {
  const api = await setup(page, [existing()]);
  await page.getByTestId("button-share-kit-a1").click();
  const x = page.getByTestId("kit-pt-x");
  await x.getByRole("textbox", { name: "Texto para X" }).fill("a".repeat(300));
  await expect(page.getByTestId("kit-count-pt-x")).toHaveClass(/text-destructive/);
  await expect(page.getByTestId("kit-save-pt")).toBeDisabled();
  await expect(page.getByRole("alert").filter({ hasText: "acima do limite" })).toBeVisible();

  await x.getByRole("textbox", { name: "Texto para X" }).fill("Escrito à mão");
  await x.getByRole("textbox", { name: "Hashtags para X" }).fill("#Snowman #Almada");
  await page.getByTestId("kit-save-pt").click();
  await expect(page.getByText("Textos gravados").first()).toBeVisible();
  expect(api.puts[0]).toEqual({ lang: "pt", posts: { x: { text: "Escrito à mão", hashtags: ["#Snowman", "#Almada"] } } });
  await expect(x.getByText("Editado à mão")).toBeVisible();

  await page.getByTestId("kit-copy-pt-x").click();
  expect((await page.evaluate(() => (window as any).__copied as string[])).at(-1)).toBe("Escrito à mão\n\n#Snowman #Almada");
});

test("descarrega as imagens nos 3 formatos e o carrossel com 10 de 12 fotos", async ({ page }) => {
  await setup(page, [existing({ images: Array.from({ length: 12 }, (_, i) => PHOTO(i + 1)) })]);
  await page.getByTestId("button-share-kit-a1").click();
  for (const [format, size] of [["link", { width: 1200, height: 630 }], ["feed", { width: 1080, height: 1350 }], ["story", { width: 1080, height: 1920 }]] as const) {
    const download = page.waitForEvent("download");
    await page.getByTestId(`kit-download-${format}`).click();
    const d = await download;
    expect(d.suggestedFilename()).toBe(`snowman-2026-12-01-${format}.jpg`);
    expect(jpegSize(readFileSync(await d.path())), format).toEqual(size);
  }
  const download = page.waitForEvent("download");
  await page.getByTestId("kit-download-carousel").click();
  const zip = unzipSync(readFileSync(await (await download).path()));
  const names = Object.keys(zip).sort();
  expect(names).toHaveLength(10);
  expect(names[0]).toBe("snowman-2026-12-01-01.jpg");
  for (const n of names) expect(jpegSize(zip[n]), n).toEqual({ width: 1080, height: 1350 });
});

test("com vídeo: aviso do Reel no Instagram e ligações para partilhar o vídeo; sem vídeo nada disso", async ({ page }) => {
  await setup(page, [existing(), existing({ id: "a2", title: "Videoclip", videoUrls: ["https://youtu.be/UnXDFIrEAUQ"] })]);
  await page.getByTestId("button-share-kit-a1").click();
  await expect(page.getByTestId("kit-pt-instagram")).toBeVisible();
  await expect(page.getByTestId("kit-reel-pt")).toHaveCount(0);
  await expect(page.getByTestId("kit-video-pt")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.getByTestId("button-share-kit-a2").click();
  await expect(page.getByTestId("kit-reel-pt")).toBeVisible();
  await expect(page.getByTestId("kit-pt-instagram").getByRole("textbox", { name: "Texto para Instagram" })).toHaveValue(/link na bio/);
  const x = page.getByTestId("kit-video-pt").getByRole("link", { name: "X" });
  expect(new URL((await x.getAttribute("href"))!).searchParams.get("url")).toBe("https://youtu.be/UnXDFIrEAUQ");
});
