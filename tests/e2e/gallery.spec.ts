import { expect, test } from "@playwright/test";
import { mockApi } from "./fixtures";

const photos = Array.from({ length: 3 }, (_, i) => ({ id: `f${i}`, type: "photo", url: `/objects/uploads/00000000-0000-4000-8000-00000000001${i}`, thumbnail: null, caption: `Foto ${i + 1}` }));

test("galeria pelo teclado: abrir, passar com as setas, fechar com Esc", async ({ page }) => {
  await mockApi(page, { "/api/gallery": photos });
  await page.goto("/galeria");
  await page.getByTestId("img-photo-f0").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("lightbox-counter")).toHaveText("1 de 3");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByTestId("lightbox-counter")).toHaveText("2 de 3");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByTestId("lightbox-counter")).toHaveText("3 de 3");
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("dialog-lightbox")).toHaveCount(0);
  // O foco volta à foto que abriu a janela.
  await expect(page.getByTestId("img-photo-f0")).toBeFocused();
});

test("galeria por gesto: deslizar passa à foto seguinte", async ({ browser }) => {
  const context = await browser.newContext({ hasTouch: true, viewport: { width: 375, height: 800 }, storageState: "tests/e2e/consented.json", locale: "pt-PT" });
  const page = await context.newPage();
  await mockApi(page, { "/api/gallery": photos });
  await page.goto("http://127.0.0.1:4173/galeria");
  await page.getByTestId("img-photo-f0").tap();
  const box = (await page.getByTestId("dialog-lightbox").boundingBox())!;
  await page.getByTestId("dialog-lightbox").dispatchEvent("touchstart", { touches: [{ identifier: 1, clientX: box.x + 300, clientY: box.y + 100 }] });
  await page.getByTestId("dialog-lightbox").dispatchEvent("touchend", { changedTouches: [{ identifier: 1, clientX: box.x + 60, clientY: box.y + 100 }] });
  await expect(page.getByTestId("lightbox-counter")).toHaveText("2 de 3");
  await context.close();
});

test("erro ao carregar mostra uma explicação e deixa tentar de novo", async ({ page }) => {
  let fail = true;
  await mockApi(page);
  await page.route("**/api/gallery", (r) => (fail ? r.fulfill({ status: 500, json: { error: "x" } }) : r.fulfill({ json: photos })));
  await page.goto("/galeria");
  await expect(page.getByTestId("state-error")).toBeVisible();
  fail = false;
  await page.getByTestId("button-retry").click();
  await expect(page.getByTestId("img-photo-f0")).toBeVisible();
});

test("sem fotos mostra uma mensagem clara", async ({ page }) => {
  await mockApi(page, { "/api/gallery": [] });
  await page.goto("/galeria");
  await expect(page.getByTestId("state-empty")).toHaveText("Ainda não há fotos.");
});

test("no telemóvel, as legendas longas ficam por baixo e não tapam a foto", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const long = "Pedro Miguel Fernandes e João Nero. Snowman ao vivo no Cine-Incrível em Almada. Agosto de 2025. Foto de Daniel Pêgo.";
  await mockApi(page, { "/api/gallery": photos.map((p) => ({ ...p, caption: long })) });
  await page.goto("/galeria");
  const photo = (await page.getByTestId("img-photo-f0").boundingBox())!;
  const caption = (await page.getByTestId("caption-f0").boundingBox())!;
  expect(caption.y).toBeGreaterThanOrEqual(photo.y + photo.height - 1);
  expect(caption.height).toBeLessThanOrEqual(40);
  await page.getByTestId("img-photo-f0").click();
  await expect(page.getByTestId("dialog-lightbox")).toContainText("Foto de Daniel Pêgo.");
});
