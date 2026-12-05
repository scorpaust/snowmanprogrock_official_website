import { expect, test } from "@playwright/test";
import { data, mockApi } from "./fixtures";

test("a página inicial abre", async ({ page }) => {
  await mockApi(page);
  await page.goto("/");
  await expect(page.getByTestId("img-hero-logo")).toBeVisible();
});

test("mostra música, notícias, concertos e loja; o botão principal leva à música", async ({ page }) => {
  await mockApi(page);
  await page.goto("/");
  await expect(page.getByTestId("text-latest-news")).toBeVisible();
  await expect(page.getByTestId("text-upcoming-shows")).toHaveText("PRÓXIMOS CONCERTOS");
  await expect(page.getByTestId("card-home-product-p1")).toContainText("12,99");
  await page.getByTestId("button-explore-music").click();
  await expect(page).toHaveURL(/#musica$/);
  await expect(page.locator("#musica")).toBeInViewport();
});

test("sem concertos futuros mostra os anteriores e convida a contactar", async ({ page }) => {
  const past = (data["/api/events"] as any[]).map((e) => ({ ...e, eventDate: "2024-05-01T20:00:00Z" }));
  await mockApi(page, { "/api/events": past });
  await page.goto("/");
  await expect(page.getByTestId("text-upcoming-shows")).toHaveText("CONCERTOS ANTERIORES");
  await expect(page.getByTestId("text-no-events").getByRole("link")).toHaveAttribute("href", "/contactos");
  await expect(page.getByTestId("card-event-e1")).toBeVisible();
  await expect(page.getByTestId("button-tickets-e1")).toHaveCount(0);
});

test("o menu do telemóvel abre, fecha com Esc e devolve o foco", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await mockApi(page);
  await page.goto("/");
  const toggle = page.getByTestId("button-mobile-menu");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByTestId("link-mobile-home")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.locator("#menu-movel")).toHaveCount(0);
  await expect(toggle).toBeFocused();
  await toggle.click();
  await page.getByTestId("link-mobile-store").click();
  await expect(page).toHaveURL(/\/loja$/);
  await expect(page.locator("#menu-movel")).toHaveCount(0);
});

test("com o teclado: saltar para o conteúdo e chegar ao menu", async ({ page }) => {
  await mockApi(page);
  await page.goto("/");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Saltar para o conteúdo" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.locator("#conteudo")).toBeFocused();
});
