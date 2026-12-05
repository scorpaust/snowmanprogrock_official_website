import { expect, test, type Page } from "@playwright/test";

// Aqui o visitante ainda não respondeu.
test.use({ storageState: { cookies: [], origins: [] } });

const EXTERNAL = new RegExp("^https://[^/]*(googletagmanager|google-analytics|youtube|spotify)");

async function setup(page: Page) {
  const external: string[] = [];
  page.on("request", (r) => { if (EXTERNAL.test(r.url())) external.push(r.url()); });
  await page.route(EXTERNAL, (r) => r.fulfill({ body: "" }));
  await page.route("**/api/**", (r) => {
    const url = r.request().url();
    if (url.endsWith("/api/spotify-settings")) return r.fulfill({ json: { embedUrl: "https://open.spotify.com/embed/album/x", displayType: "banner", isActive: 1 } });
    if (url.endsWith("/api/news")) return r.fulfill({ json: [{ id: "n1", title: "T", content: "c", images: [], videoUrls: ["https://youtu.be/KFLrODgIx4k"], featured: 0, publishedAt: "2026-01-01" }] });
    return r.fulfill({ json: [] });
  });
  return external;
}

test("ao recusar, nenhum pedido sai para Google, YouTube ou Spotify, e o site funciona", async ({ page }) => {
  const external = await setup(page);
  await page.goto("/");
  await expect(page.getByTestId("consent-banner")).toBeVisible();
  await page.getByTestId("button-consent-reject").click();
  await expect(page.getByTestId("consent-banner")).toBeHidden();
  await expect(page.getByTestId("hero-image")).toBeAttached();
  await expect(page.getByTestId("consent-placeholder").first()).toBeVisible();
  await page.goto("/noticias/n1");
  await expect(page.getByTestId("consent-placeholder").first()).toBeVisible();
  expect(external).toEqual([]);
});

test("antes de responder também não sai nada", async ({ page }) => {
  const external = await setup(page);
  await page.goto("/");
  await page.waitForTimeout(1500);
  expect(external).toEqual([]);
});

test("ao aceitar, carrega os leitores; a escolha pode mudar no rodapé", async ({ page }) => {
  const external = await setup(page);
  await page.goto("/");
  await page.getByTestId("button-consent-accept").click();
  await expect(page.getByTestId("spotify-iframe")).toBeAttached();
  await expect(page.getByTestId("hero-video")).toBeAttached();
  await expect.poll(() => external.some((u) => u.includes("spotify"))).toBe(true);

  await page.getByTestId("button-cookie-settings").click();
  await page.getByTestId("switch-consent-media").click();
  await page.getByTestId("button-consent-save").click();
  await expect(page.getByTestId("spotify-iframe")).toHaveCount(0);
  await expect(page.getByTestId("consent-placeholder").first()).toBeVisible();
});

test("o botão no lugar do vídeo aceita só vídeos e música", async ({ page }) => {
  await setup(page);
  await page.goto("/noticias/n1");
  await page.getByTestId("button-consent-reject").click();
  await page.getByTestId("consent-placeholder").first().getByRole("button").click();
  await expect(page.locator("iframe[src*='youtube-nocookie.com/embed/KFLrODgIx4k']")).toBeAttached();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("snowman_consent_v1")!).analytics)).toBe(false);
});

test("com pedido de menos movimento, a página inicial mostra imagem parada", async ({ page }) => {
  await setup(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByTestId("button-consent-accept").click();
  await expect(page.getByTestId("hero-image")).toBeAttached();
  await expect(page.getByTestId("hero-video")).toHaveCount(0);
});

for (const [path, title] of [["/privacidade", "Política de privacidade"], ["/terms-of-sale", "Terms of sale"], ["/agb", "Verkaufsbedingungen"]]) {
  test(`a página legal ${path} abre pelo rodapé, sem campos por preencher`, async ({ page }) => {
    await setup(page);
    await page.goto("/");
    await page.getByTestId("button-consent-reject").click();
    await page.goto(path);
    await expect(page.getByTestId("text-legal-title")).toHaveText(title);
    await expect(page.getByTestId("text-legal-draft")).toHaveCount(0);
    await expect(page.locator("main")).toContainText("176 280 340");
    await expect(page.locator("main")).not.toContainText("PREENCHER");
    await expect(page.getByTestId("link-privacy")).toBeVisible();
    await expect(page.getByTestId("link-terms")).toBeVisible();
  });
}
