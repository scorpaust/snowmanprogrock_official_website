import { expect, test, type Page } from "@playwright/test";

const ADMIN_ONLY = ["Produtos", "Encomendas", "Comentários", "Utilizadores"];

async function as(page: Page, role: "admin" | "editor") {
  await page.route("**/api/**", (r) => r.fulfill({ json: [] }));
  await page.route("**/api/auth/me", (r) => r.fulfill({ json: { id: "1", username: "ana", role } }));
  await page.route("**/api/admin/stats", (r) => r.fulfill({ json: { news: 3 } }));
}

test("o administrador vê todo o menu", async ({ page }) => {
  await as(page, "admin");
  await page.goto("/admin");
  for (const name of ["Notícias", ...ADMIN_ONLY]) {
    await expect(page.getByTestId(`nav-${name.toLowerCase()}`)).toBeVisible();
  }
});

test("o editor só vê o que pode usar", async ({ page }) => {
  await as(page, "editor");
  await page.goto("/admin");
  await expect(page.getByTestId("nav-notícias")).toBeVisible();
  for (const name of ADMIN_ONLY) await expect(page.getByTestId(`nav-${name.toLowerCase()}`)).toHaveCount(0);
});

test("o editor que abre uma página reservada vê uma explicação", async ({ page }) => {
  await as(page, "editor");
  await page.goto("/admin/utilizadores");
  await expect(page.getByText("Só os administradores podem abrir esta página.")).toBeVisible();
});

for (const [status, text] of [[401, "Utilizador ou palavra-passe errados."], [429, "Demasiadas tentativas. Espera 15 minutos."]] as const) {
  test(`entrada com erro ${status} mostra uma mensagem clara`, async ({ page }) => {
    await page.route("**/api/**", (r) => r.fulfill({ status: 401, json: { error: "x" } }));
    await page.route("**/api/auth/login", (r) => r.fulfill({ status, json: { error: "x" } }));
    await page.goto("/admin/login");
    await page.getByTestId("input-username").fill("ana");
    await page.getByTestId("input-password").fill("errada");
    await page.locator("button[type=submit]").click();
    await expect(page.getByText(text, { exact: true }).first()).toBeVisible();
  });
}
