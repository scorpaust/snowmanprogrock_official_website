import { expect, test } from "@playwright/test";
import { mockApi } from "./fixtures";

test("depois de uma publicação, abrir uma página nova não fica em branco", async ({ page }) => {
  await mockApi(page);
  await page.goto("/");
  // Simula uma publicação: os ficheiros das páginas antigas deixam de existir.
  let gone = true;
  await page.route(/\/assets\/Checkout-.*\.js$/, (r) => (gone ? r.fulfill({ status: 404, body: "" }) : r.continue()));
  let reloads = 0;
  page.on("load", () => { reloads++; gone = false; });
  await page.getByTestId("link-cart").click();
  await expect(page.getByTestId("text-checkout-title")).toBeVisible({ timeout: 15000 });
  expect(reloads).toBe(1);
});

test("se continuar a falhar, mostra um aviso com tentar de novo, sem ciclo", async ({ page }) => {
  await mockApi(page);
  await page.goto("/");
  await page.route(/\/assets\/Checkout-.*\.js$/, (r) => r.fulfill({ status: 404, body: "" }));
  let reloads = 0;
  page.on("load", () => reloads++);
  await page.getByTestId("link-cart").click();
  await expect(page.getByTestId("state-error")).toBeVisible({ timeout: 15000 });
  await page.waitForTimeout(2000);
  expect(reloads).toBe(1);
});
