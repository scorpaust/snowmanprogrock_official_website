import { expect, test, type Page } from "@playwright/test";

const base = { name: "X", nameEn: null, description: "d", price: 1299, categoryId: "c", images: [], featured: 0, isActive: 1, stock: 5 };
const products = [
  { ...base, id: "cd", type: "physical", available: true },
  { ...base, id: "ep", type: "digital", stock: 0, available: false, digitalFileUrl: null },
];

async function setup(page: Page) {
  await page.route("**/api/**", (r) => r.fulfill({ json: [] }));
  await page.route("**/api/auth/me", (r) => r.fulfill({ json: { id: "1", username: "ana", role: "admin" } }));
  await page.route("**/api/products", (r) => r.fulfill({ json: products }));
  await page.route("**/api/shop/config", (r) => r.fulfill({ json: { open: false, shippingRates: [{ country: "PT", amount: 450 }] } }));
}

test("o painel avisa que falta o ficheiro digital", async ({ page }) => {
  await setup(page);
  await page.goto("/admin/produtos");
  await expect(page.getByTestId("text-not-sellable-ep")).toContainText("falta carregar o ficheiro digital");
  await expect(page.getByTestId("text-not-sellable-cd")).toHaveCount(0);
});

test("a loja não deixa comprar um produto sem ficheiro", async ({ page }) => {
  await setup(page);
  await page.goto("/loja");
  await expect(page.getByTestId("button-add-to-cart-ep")).toBeDisabled();
  await expect(page.getByTestId("button-add-to-cart-ep")).toHaveText("Indisponível");
  await expect(page.getByTestId("button-add-to-cart-cd")).toBeEnabled();
});

test("guarda portes em cêntimos e recusa valores errados", async ({ page }) => {
  await setup(page);
  const sent: any[] = [];
  await page.route("**/api/admin/shipping-rates", (r) => { sent.push(r.request().postDataJSON()); return r.fulfill({ json: [] }); });
  await page.goto("/admin/encomendas");
  await expect(page.getByTestId("input-rate-euros-0")).toHaveValue("4,50");
  await page.getByTestId("button-add-rate").click();
  await page.getByTestId("input-rate-country-1").fill("es");
  await page.getByTestId("input-rate-euros-1").fill("abc");
  await page.getByTestId("button-save-rates").click();
  await expect(page.getByText("Confirma os portes", { exact: true }).first()).toBeVisible();
  expect(sent).toHaveLength(0);
  await page.getByTestId("input-rate-euros-1").fill("7,9");
  await page.getByTestId("button-save-rates").click();
  await expect.poll(() => sent.length).toBe(1);
  expect(sent[0]).toEqual([{ country: "PT", amount: 450 }, { country: "ES", amount: 790 }]);
});

test("a equipa não pode marcar uma encomenda como paga", async ({ page }) => {
  await setup(page);
  await page.route("**/api/admin/orders", (r) => r.fulfill({ json: [{
    id: "o1", orderNumber: "ORD-1", customerName: "Ana", customerEmail: "a@b.pt", totalAmount: 1699, shippingAmount: 400,
    status: "pending", needsReview: 1, createdAt: "2026-12-01T10:00:00Z", notes: null, shippingAddress: null, paymentMethod: "stripe",
  }] }));
  await page.goto("/admin/encomendas");
  await page.locator("tbody button").first().click();
  await expect(page.getByTestId("text-needs-review")).toBeVisible();
  await page.getByTestId("trigger-order-status").click();
  await expect(page.getByRole("option")).toHaveText(["Pendente", "Cancelado"]);
});
