import { expect, test, type Page } from "@playwright/test";

const cd = { id: "cd", name: "CD Teste", nameEn: "Test CD", price: 1299, type: "physical", images: [] };
const order = {
  id: "o1", orderNumber: "ORD-1", customerName: "Ana", customerEmail: "ana@b.pt", customerPhone: null,
  shippingAddress: JSON.stringify({ street: "Rua A, 1", city: "Lisboa", postalCode: "1000-001", country: "PT" }),
  shippingAmount: 400, totalAmount: 1699, status: "pending",
};
const quote = { lines: [{ productId: "cd", price: 1299, total: 1299 }], subtotal: 1299, needsShipping: true };

async function setup(page: Page, over: Record<string, unknown> = {}) {
  await page.addInitScript((p) => {
    if (!localStorage.getItem("snowman_cart")) {
      localStorage.setItem("snowman_cart", JSON.stringify({ items: [{ product: p, quantity: 1 }], total: 1299 }));
    }
  }, cd);
  await page.route("**/api/**", (r) => r.fulfill({ json: [] }));
  await page.route("**/api/customer/me", (r) => r.fulfill({ json: { id: "ana" } }));
  await page.route("**/api/shop/config", (r) => r.fulfill({ json: over.config ?? { open: true, shippingRates: [{ country: "PT", amount: 400 }] } }));
  await page.route("**/api/checkout/quote", (r) => {
    const withCountry = !!r.request().postDataJSON().country;
    return r.fulfill({ json: over.quote ?? { ...quote, shipping: withCountry ? 400 : null, total: withCountry ? 1699 : null } });
  });
  await page.route("**/api/orders/o1", (r) => r.fulfill({ json: { ...order, ...(over.order as object) } }));
  await page.route("**/api/orders/o1/items", (r) => r.fulfill({ json: [{ id: "i", productId: "cd", productName: "CD Teste", quantity: 2, price: 1299 }] }));
}
const fill = async (page: Page) => {
  await page.getByTestId("input-name").fill("Ana Silva");
  await page.getByTestId("input-email").fill("ana@b.pt");
  await page.getByTestId("input-street").fill("Rua A, 1");
  await page.getByTestId("input-city").fill("Lisboa");
  await page.getByTestId("input-postalCode").fill("1000-001");
  await page.getByTestId("select-country").selectOption("PT");
};
const cartSize = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("snowman_cart")!).items.length);

test("envia o total certo e mantém o carrinho até pagar", async ({ page }) => {
  await setup(page);
  let body: any;
  await page.route("**/api/checkout", (r) => { body = r.request().postDataJSON(); return r.fulfill({ status: 201, json: { orderId: "o1", clientSecret: "x", total: 1699 } }); });
  await page.goto("/loja/checkout");
  await fill(page);
  await expect(page.getByTestId("text-total-amount")).toHaveText(/16,99/);
  await page.getByTestId("button-continue-to-payment").click();
  await expect(page.getByTestId("card-payment")).toBeVisible();
  expect(body).toMatchObject({ expectedTotal: 1699, items: [{ productId: "cd", quantity: 1 }], address: { country: "PT" } });
  expect(await cartSize(page)).toBe(1);
});

test("uma falha mostra porquê, e repetir usa a mesma chave", async ({ page }) => {
  await setup(page);
  const keys: string[] = [];
  await page.route("**/api/checkout", (r) => { keys.push(r.request().postDataJSON().checkoutKey); return r.fulfill({ status: 409, json: { error: "out_of_stock" } }); });
  await page.goto("/loja/checkout");
  await fill(page);
  for (let i = 1; i <= 2; i++) {
    await page.getByTestId("button-continue-to-payment").click();
    await expect.poll(() => keys.length).toBe(i);
    await expect(page.getByTestId("button-continue-to-payment")).toBeEnabled();
  }
  await expect(page.getByText("Não há unidades suficientes de um produto. Reduz a quantidade.", { exact: true }).first()).toBeVisible();
  expect(keys[0]).toBe(keys[1]);
});

test("avisa quando o preço mudou", async ({ page }) => {
  await setup(page, { quote: { lines: [{ productId: "cd", price: 1500, total: 1500 }], subtotal: 1500, needsShipping: true, shipping: null, total: null } });
  await page.goto("/loja/checkout");
  await expect(page.getByTestId("text-price-changed")).toBeVisible();
});

test("em inglês não aparece português", async ({ page }) => {
  await setup(page);
  await page.goto("/store/checkout");
  await expect(page.getByTestId("text-checkout-title")).toHaveText("Checkout");
  await expect(page.getByTestId("cart-item-cd")).toContainText("Test CD");
  expect(await page.locator("main").innerText()).not.toMatch(/Carrinho|Morada|Portes|Pagamento|Quantidade|Nome completo/);
});

test("loja fechada não deixa comprar", async ({ page }) => {
  await setup(page, { config: { open: false, shippingRates: [] } });
  await page.goto("/loja/checkout");
  await expect(page.getByTestId("text-checkout-message")).toContainText("ainda não está aberta");
  await expect(page.getByTestId("button-continue-to-payment")).toHaveCount(0);
});

test("sem sessão pede para entrar e guarda o carrinho", async ({ page }) => {
  await setup(page);
  await page.route("**/api/customer/me", (r) => r.fulfill({ status: 401, json: { error: "x" } }));
  await page.goto("/loja/checkout");
  await expect(page.getByTestId("button-login-to-checkout")).toBeVisible();
  expect(await cartSize(page)).toBe(1);
});

const visit = async (page: Page, query = "") => {
  await page.addInitScript(() => sessionStorage.getItem("posto") || (sessionStorage.setItem("posto", "1"), sessionStorage.setItem("snowman_checkout_order", "o1")));
  await page.goto(`/loja/pedido/o1${query}`);
};

test("confirmação paga mostra valores certos e esvazia o carrinho", async ({ page }) => {
  await setup(page, { order: { status: "paid" } });
  await visit(page);
  await expect(page.getByTestId("text-order-paid")).toBeVisible();
  await expect(page.getByTestId("text-item-total-cd")).toHaveText(/25,98/);
  await expect(page.getByTestId("text-order-total")).toHaveText(/16,99/);
  expect(await page.locator("main").innerText()).not.toContain("NaN");
  await expect.poll(() => cartSize(page)).toBe(0);
});

test("Multibanco fica pendente, esvazia o carrinho e atualiza sozinho", async ({ page }) => {
  await setup(page);
  await visit(page, "?redirect_status=pending");
  await expect(page.getByTestId("text-order-pending")).toBeVisible();
  await expect.poll(() => cartSize(page)).toBe(0);
  await page.route("**/api/orders/o1", (r) => r.fulfill({ json: { ...order, status: "paid" } }));
  await expect(page.getByTestId("text-order-paid")).toBeVisible({ timeout: 12000 });
});

test("pagamento falhado mantém o carrinho", async ({ page }) => {
  await setup(page);
  await visit(page, "?redirect_status=failed");
  await expect(page.getByTestId("text-order-pending")).toBeVisible();
  expect(await cartSize(page)).toBe(1);
});
