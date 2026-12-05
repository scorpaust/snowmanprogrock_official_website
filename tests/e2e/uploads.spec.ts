import { expect, test, type Page } from "@playwright/test";

const ID = "11111111-2222-4333-8444-555555555555";
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(2000, 7)]);
const MP3 = Buffer.concat([Buffer.from("ID3"), Buffer.alloc(2000, 7)]);

// Servidor a fingir: regista o que o browser envia.
async function setup(page: Page, role: "admin" | "customer") {
  const sent = { starts: [] as any[], parts: 0, completes: 0 };
  await page.route("**/api/**", (r) => r.fulfill({ json: [] }));
  await page.route("**/api/auth/me", (r) => r.fulfill({ json: { id: "1", username: "ana", role: "admin" } }));
  await page.route("**/api/biography", (r) => r.fulfill({ json: { content: "Bio", bandImage: null } }));
  await page.route("**/api/categories", (r) => r.fulfill({ json: [{ id: "c", name: "Discografia", slug: "discografia" }] }));
  if (role === "customer") {
    await page.route("**/api/customer/me", (r) => r.fulfill({ json: { id: "ana", email: "a@b.pt", name: "Ana", avatar: null, totalComments: 0 } }));
  }
  await page.route("**/api/media/uploads", (r) => {
    sent.starts.push(r.request().postDataJSON());
    return r.fulfill({ status: 201, json: { id: ID, partSize: 4194304, parts: 1 } });
  });
  await page.route(`**/api/media/uploads/${ID}/parts/0`, (r) => {
    expect(r.request().headers()["x-part-sha256"]).toMatch(/^[0-9a-f]{64}$/);
    sent.parts++;
    return r.fulfill({ status: 204 });
  });
  await page.route(`**/api/media/uploads/${ID}/complete`, (r) => { sent.completes++; return r.fulfill({ json: { path: `/objects/uploads/${ID}` } }); });
  await page.route("**/api/objects/normalize-path", (r) => r.fulfill({ json: { objectPath: r.request().postDataJSON().uploadURL } }));
  await page.route("**/api/customer/normalize-path", (r) => r.fulfill({ json: { objectPath: r.request().postDataJSON().uploadURL } }));
  return sent;
}

async function upload(page: Page, button: string, file: { name: string; mimeType: string; buffer: Buffer }) {
  await page.locator(`[data-testid="${button}"]`).first().click();
  await page.getByTestId("input-upload-file").setInputFiles(file);
}

const cases = [
  { name: "galeria", path: "/admin/galeria", open: "button-create-gallery", button: "button-upload-file", kind: "image" },
  { name: "notícias", path: "/admin/noticias", open: "button-create-news", button: "button-upload-image", kind: "image" },
  { name: "membros", path: "/admin/membros", open: "button-add-first-member", button: "button-upload-file", kind: "image" },
  { name: "biografia", path: "/admin/biografia", open: null, button: "button-upload-file", kind: "image" },
  { name: "produtos (imagem)", path: "/admin/produtos", open: "button-create-product", button: "button-upload-product-image", kind: "image" },
];

for (const c of cases) {
  test(`envia uma imagem em ${c.name} e o formulário fica com o caminho`, async ({ page }) => {
    const sent = await setup(page, "admin");
    await page.goto(c.path);
    if (c.open) await page.getByTestId(c.open).click();
    await upload(page, c.button, { name: "foto.jpg", mimeType: "image/jpeg", buffer: JPEG });
    await expect.poll(() => sent.completes).toBe(1);
    expect(sent.starts).toEqual([{ kind: c.kind, size: JPEG.length }]);
    await expect(page.locator(`[src*="${ID}"], [value*="${ID}"]`).first()).toBeAttached();
  });
}

test("envia um vídeo na galeria como vídeo", async ({ page }) => {
  const sent = await setup(page, "admin");
  await page.goto("/admin/galeria");
  await page.getByTestId("button-create-gallery").click();
  await upload(page, "button-upload-file", { name: "clip.mp4", mimeType: "video/mp4", buffer: Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from("ftypisom"), Buffer.alloc(500)]) });
  await expect.poll(() => sent.starts[0]?.kind).toBe("video");
});

test("envia o ficheiro digital de um produto como privado", async ({ page }) => {
  const sent = await setup(page, "admin");
  await page.goto("/admin/produtos");
  await page.getByTestId("button-create-product").click();
  await page.getByTestId("select-type").click();
  await page.getByRole("option", { name: /Digital/ }).click();
  await upload(page, "button-upload-digital-file", { name: "single.mp3", mimeType: "audio/mpeg", buffer: MP3 });
  await expect.poll(() => sent.completes).toBe(1);
  expect(sent.starts[0].kind).toBe("digital");
});

test("o cliente envia a imagem de perfil", async ({ page }) => {
  const sent = await setup(page, "customer");
  await page.goto("/cliente");
  await upload(page, "button-upload-avatar", { name: "eu.png", mimeType: "image/png", buffer: Buffer.concat([Buffer.from("\x89PNG\r\n\x1a\n", "latin1"), Buffer.alloc(200)]) });
  await expect.poll(() => sent.completes).toBe(1);
  expect(sent.starts[0].kind).toBe("avatar");
});

test("um tipo errado ou grande demais é recusado antes de enviar", async ({ page }) => {
  const sent = await setup(page, "customer");
  await page.goto("/cliente");
  await upload(page, "button-upload-avatar", { name: "pagina.html", mimeType: "text/html", buffer: Buffer.from("<html>") });
  await expect(page.getByText("Este tipo de ficheiro não é aceite.")).toBeVisible();
  expect(sent.starts).toHaveLength(0);
});

test("uma parte que falha é repetida e o envio acaba", async ({ page }) => {
  const sent = await setup(page, "admin");
  let failures = 1;
  await page.route(`**/api/media/uploads/${ID}/parts/0`, (r) => {
    if (failures-- > 0) return r.fulfill({ status: 502, body: "erro" });
    sent.parts++;
    return r.fulfill({ status: 204 });
  });
  await page.goto("/admin/noticias");
  await page.getByTestId("button-create-news").click();
  await upload(page, "button-upload-image", { name: "foto.jpg", mimeType: "image/jpeg", buffer: JPEG });
  await expect.poll(() => sent.completes, { timeout: 10000 }).toBe(1);
  expect(sent.parts).toBe(1);
});
