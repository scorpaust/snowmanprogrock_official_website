import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { data, mockApi } from "./fixtures";

const NETWORKS = /^https:\/\/([^/]*\.)?(facebook\.com|x\.com|twitter\.com|linkedin\.com|instagram\.com|ytimg\.com)\//;
const PHOTO = (n: number) => `/objects/uploads/00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const base = (data["/api/news"] as any[])[0];
const withVideo = { ...base, id: "v1", title: "Vídeo novo", videoUrls: ["https://youtu.be/UnXDFIrEAUQ"] };
const manyPhotos = { ...base, id: "f12", title: "Doze fotos", images: Array.from({ length: 12 }, (_, i) => PHOTO(i + 1)), shareImage: PHOTO(5) };
const news = [base, withVideo, manyPhotos, ...(data["/api/news"] as any[]).slice(1)];

// Largura e altura de um JPEG, lidas do cabeçalho.
function jpegSize(buf: Buffer) {
  let i = 2;
  while (i < buf.length) {
    const marker = buf[i + 1];
    const len = buf.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xc3) return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
    i += 2 + len;
  }
  throw new Error("JPEG sem tamanho");
}

async function setup(page: Page, opts: { clipboard?: "ok" | "blocked"; share?: "files" | "one" | "none" } = {}) {
  const external: string[] = [];
  page.on("request", (r) => { if (NETWORKS.test(r.url())) external.push(r.url()); });
  await page.context().route(NETWORKS, (r) => r.fulfill({ body: "" }));
  await mockApi(page, { "/api/news": news });
  await page.route("**/objects/**", (r) => r.fulfill({ status: 404 }));
  await page.addInitScript(({ clipboard, share }) => {
    (window as any).__copied = [];
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: (t: string) => (clipboard === "blocked" ? Promise.reject(new Error("não")) : ((window as any).__copied.push(t), Promise.resolve())) },
    });
    (window as any).__shared = null;
    if (share === "none") {
      Object.defineProperty(navigator, "share", { configurable: true, value: undefined });
      Object.defineProperty(navigator, "canShare", { configurable: true, value: undefined });
    } else {
      Object.defineProperty(navigator, "canShare", { configurable: true, value: (d: any) => share === "files" || (d.files?.length ?? 0) <= 1 });
      Object.defineProperty(navigator, "share", {
        configurable: true,
        value: async (d: any) => {
          const sizes = await Promise.all((d.files ?? []).map(async (f: File) => {
            const b = await createImageBitmap(f);
            return `${b.width}x${b.height}`;
          }));
          (window as any).__shared = { count: d.files?.length ?? 0, sizes, text: d.text ?? "", url: d.url ?? "" };
        },
      });
    }
  }, { clipboard: opts.clipboard ?? "ok", share: opts.share ?? "none" });
  return external;
}

test("os botões são ligações simples, nada é pedido às redes antes do clique, e o X leva o texto", async ({ page, context }) => {
  const external = await setup(page);
  await page.goto("/noticias/n1");
  await expect(page.getByTestId("share-x")).toBeVisible();
  expect(external).toEqual([]);

  const x = new URL((await page.getByTestId("share-x").getAttribute("href"))!);
  expect(x.origin + x.pathname).toBe("https://x.com/intent/tweet");
  expect(x.searchParams.get("text")).toContain("#Snowman");
  expect(x.searchParams.get("url")).toMatch(/\/noticias\/n1\?lang=pt&utm_source=x&utm_medium=social$/);
});

test("Facebook e LinkedIn: copiam o texto, explicam como colar e só depois abrem a rede", async ({ page, context }) => {
  const external = await setup(page);
  await page.goto("/noticias/n1");
  await page.getByTestId("share-linkedin").click();
  const dialog = page.getByTestId("share-paste");
  await expect(dialog.getByRole("heading", { name: "Publicar no LinkedIn" })).toBeVisible();
  await expect(page.getByTestId("share-paste-status")).toHaveText("Texto copiado. Cola-o na publicação.");
  await expect(dialog).toContainText("Ctrl+V");
  const copied = await page.evaluate(() => (window as any).__copied as string[]);
  expect(copied.at(-1)).toContain("#Snowman");
  await expect(page.getByTestId("share-paste-text")).toHaveValue(copied.at(-1)!);
  expect(external).toEqual([]);

  const open = page.getByTestId("share-paste-open");
  await expect(open).toHaveAttribute("target", "_blank");
  await expect(open).toHaveAttribute("rel", "noopener noreferrer");
  const popup = context.waitForEvent("page");
  await open.click();
  expect((await popup).url()).toContain("https://www.linkedin.com/sharing/share-offsite/?url=");
  await expect(dialog).toBeHidden();

  await page.getByTestId("share-facebook").click();
  await expect(dialog.getByRole("heading", { name: "Publicar no Facebook" })).toBeVisible();
  expect(new URL((await open.getAttribute("href"))!).searchParams.get("u")).toContain("utm_source=facebook");
  await page.getByRole("button", { name: "Fechar" }).click();
  await expect(dialog).toBeHidden();
});

test("em inglês, os nomes e o texto estão em inglês", async ({ page }) => {
  await setup(page);
  await page.goto("/news/n1");
  await expect(page.getByRole("link", { name: "Share on X" })).toBeVisible();
  const x = new URL((await page.getByTestId("share-x").getAttribute("href"))!);
  expect(x.searchParams.get("text")).toContain("Snowman return to the studio");
  expect(x.searchParams.get("url")).toContain("/news/n1?lang=en");
});

test("se a cópia falha, o texto aparece para copiar à mão e a partilha abre na mesma", async ({ page, context }) => {
  await setup(page, { clipboard: "blocked" });
  await page.goto("/noticias/n1");
  await page.getByTestId("share-facebook").click();
  await expect(page.getByTestId("share-paste-status")).toContainText("Não foi possível copiar");
  await expect(page.getByTestId("share-paste-text")).toHaveValue(/#Snowman/);
  const popup = context.waitForEvent("page");
  await page.getByTestId("share-paste-open").click();
  expect((await popup).url()).toContain("facebook.com/sharer/sharer.php");
});

test("em inglês, a janela de colar está em inglês", async ({ page }) => {
  await setup(page);
  await page.goto("/news/n1");
  await page.getByTestId("share-linkedin").click();
  await expect(page.getByRole("heading", { name: "Post on LinkedIn" })).toBeVisible();
  await expect(page.getByTestId("share-paste-open")).toHaveText(/Open LinkedIn/);
  await expect(page.getByRole("button", { name: "Close" })).toBeVisible();
});

test("partilhar o vídeo só aparece com vídeo e usa o endereço do YouTube", async ({ page }) => {
  await setup(page);
  await page.goto("/noticias/n1");
  await expect(page.getByTestId("share-x")).toBeVisible();
  await expect(page.getByTestId("share-video")).toHaveCount(0);
  await page.goto("/noticias/v1");
  await expect(page.getByTestId("share-video")).toBeVisible();
  const x = new URL((await page.getByTestId("share-video-x").getAttribute("href"))!);
  expect(x.searchParams.get("url")).toBe("https://youtu.be/UnXDFIrEAUQ");
  expect(x.searchParams.get("text")).toContain("/noticias/v1?lang=pt");
  await page.getByTestId("share-video-facebook").click();
  expect(new URL((await page.getByTestId("share-paste-open").getAttribute("href"))!).searchParams.get("u")).toBe("https://youtu.be/UnXDFIrEAUQ");
  await expect(page.getByTestId("share-paste-text")).toHaveValue(/\/noticias\/v1\?lang=pt&utm_source=facebook/);
});

test("Instagram no computador: descarrega a imagem 1080x1350 e copia o texto", async ({ page }) => {
  await setup(page, { share: "none" });
  await page.goto("/noticias/n1");
  const download = page.waitForEvent("download");
  await page.getByTestId("share-instagram").click();
  const file = await (await download).path();
  expect(jpegSize(readFileSync(file))).toEqual({ width: 1080, height: 1350 });
  await expect(page.getByTestId("share-notice")).toContainText("Imagem descarregada e texto copiado");
  expect((await page.evaluate(() => (window as any).__copied as string[])).at(-1)).toContain("Link na bio");
});

test("Instagram no telemóvel: carrossel de 10 imagens 1080x1350 numa notícia com 12 fotos", async ({ page }) => {
  await setup(page, { share: "files" });
  await page.goto("/noticias/f12");
  await page.getByTestId("share-instagram").click();
  await expect(page.getByTestId("share-notice")).toContainText("Escolhe o Instagram");
  const shared = await page.evaluate(() => (window as any).__shared);
  expect(shared.count).toBe(10);
  expect(new Set(shared.sizes)).toEqual(new Set(["1080x1350"]));
});

test("Instagram num aparelho que só aceita uma imagem: envia só a primeira e avisa", async ({ page }) => {
  await setup(page, { share: "one" });
  await page.goto("/noticias/f12");
  await page.getByTestId("share-instagram").click();
  await expect(page.getByTestId("share-notice")).toContainText("Só foi possível enviar uma imagem");
  expect((await page.evaluate(() => (window as any).__shared)).count).toBe(1);
});

test("a lista de notícias tem botões em cada cartão, e a página passa no axe", async ({ page }) => {
  await setup(page, { share: "files" });
  await page.goto("/noticias");
  await expect(page.getByTestId("card-news-n1").getByTestId("share-x")).toBeVisible();
  await expect(page.getByTestId("card-news-n1").getByTestId("share-native")).toBeVisible();
  await page.goto("/noticias/v1");
  await expect(page.getByTestId("share-video")).toBeVisible();
  const result = await new AxeBuilder({ page }).include("[data-testid='share-video']").include("[role='group']")
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
});

test("os botões funcionam só com o teclado", async ({ page }) => {
  await setup(page);
  await page.goto("/noticias/n1");
  await page.getByTestId("share-copy").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("share-notice")).toContainText("Endereço copiado");
});

test("a janela de colar é acessível e fecha com Esc, devolvendo o foco ao botão", async ({ page }) => {
  await setup(page);
  await page.goto("/noticias/n1");
  await page.getByTestId("share-linkedin").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("share-paste")).toBeVisible();
  const result = await new AxeBuilder({ page }).include("[data-testid='share-paste']")
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  expect(result.violations.map((v) => v.id)).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("share-paste")).toBeHidden();
  await expect(page.getByTestId("share-linkedin")).toBeFocused();
});
