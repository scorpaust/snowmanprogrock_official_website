import { expect, test } from "@playwright/test";

const photo = (id: string) => ({ id, type: "photo", url: `/objects/uploads/${id}`, caption: null });
// Um nome que não é o computador local: o site comporta-se como publicado.
test.use({ launchOptions: { args: ["--host-resolver-rules=MAP snowman.test 127.0.0.1"] } });

const ID = "02caf81e-a381-4e52-9190-cf0bb64156b7";

test("no telemóvel, as fotos vêm do CDN em tamanho reduzido, nunca o original", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  const originals: string[] = [];
  page.on("request", (r) => { if (new URL(r.url()).pathname.startsWith("/objects/")) originals.push(r.url()); });
  await page.route("**/api/**", (r) => r.fulfill({ json: r.request().url().endsWith("/api/gallery") ? [photo(ID)] : [] }));
  // O CDN não existe no computador: devolve uma imagem pequena verdadeira.
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=", "base64");
  await page.route("**/.netlify/images**", (r) => r.fulfill({ contentType: "image/png", body: png }));
  const loaded = page.waitForResponse((r) => r.url().endsWith("/api/gallery"), { timeout: 30000 });
  await page.goto("http://snowman.test:4173/galeria");
  await loaded;
  const img = page.locator(`img[src*="${ID}"]`).first();
  await expect(img).toHaveAttribute("src", new RegExp(`^/\\.netlify/images\\?url=%2Fobjects%2Fuploads%2F${ID}&w=800`));
  await expect(img).toHaveAttribute("srcset", /w=400&q=80 400w, .*w=800&q=80 800w, .*w=1600&q=80 1600w/);
  expect(originals).toEqual([]);
});

test("sem imagem aparece o logótipo da banda, nunca uma foto de terceiros", async ({ page }) => {
  const product = { id: "p", name: "CD", description: "d", price: 999, type: "physical", images: [], isActive: 1, featured: 0, stock: 3, available: true, categoryId: "c" };
  await page.route("**/api/**", (r) => r.fulfill({ json: r.request().url().endsWith("/api/products") ? [product] : [] }));
  const external: string[] = [];
  page.on("request", (r) => { if (!r.url().startsWith("http://127.0.0.1")) external.push(r.url()); });
  await page.goto("/loja");
  await expect(page.getByTestId("img-product-p")).toHaveAttribute("data-fallback", "true");
  expect(external.filter((u) => u.includes("unsplash"))).toEqual([]);
});

test("uma imagem que falha troca para o logótipo", async ({ page }) => {
  await page.route("**/api/**", (r) => r.fulfill({ json: r.request().url().endsWith("/api/gallery") ? [photo(ID)] : [] }));
  await page.route(`**/objects/**`, (r) => r.fulfill({ status: 404 }));
  await page.goto("/galeria");
  await expect(page.locator("img[data-fallback=true]").first()).toBeVisible();
});
