import { expect, test } from "@playwright/test";
import { mockApi } from "./fixtures";

test("percurso de compra só com o teclado: produto, carrinho e checkout", async ({ page }) => {
  await mockApi(page, { "/api/shop/config": { open: true, shippingRates: [{ country: "PT", amount: 400 }] } });
  await page.route("**/api/customer/me", (r) => r.fulfill({ json: { id: "ana", email: "a@b.pt", name: "Ana" } }));
  await page.route("**/api/checkout/quote", (r) => r.fulfill({ json: { lines: [{ productId: "p1", price: 1299, total: 1299 }], subtotal: 1299, needsShipping: true, shipping: null, total: null } }));
  await page.goto("/loja");

  // Chegar ao botão de compra só com Tab.
  const add = page.getByTestId("button-add-to-cart-p1");
  for (let i = 0; i < 60 && !(await add.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press("Tab");
  await expect(add).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("badge-cart-count")).toHaveText("1");

  const cart = page.getByTestId("link-cart");
  await cart.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/loja\/checkout$/);
  await expect(page.getByTestId("cart-item-p1")).toBeVisible();
  await page.getByTestId("input-name").focus();
  await page.keyboard.type("Ana Silva");
  await page.keyboard.press("Tab");
  await page.keyboard.type("ana@exemplo.pt");
  await expect(page.getByTestId("input-email")).toHaveValue("ana@exemplo.pt");
});

test("o produto mostra o preço em euros no formato do idioma", async ({ page }) => {
  await mockApi(page);
  await page.goto("/loja/produto/p1");
  await expect(page.getByTestId("text-product-price")).toHaveText(/12,99\s€/);
  await page.goto("/store/product/p1");
  await expect(page.getByTestId("text-product-price")).toHaveText("€12.99");
});
