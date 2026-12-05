import { expect, test } from "@playwright/test";

for (const [status, text] of [[429, "Enviaste muitas mensagens. Tenta daqui a uma hora."], [500, "Tenta de novo daqui a pouco. O teu texto ficou guardado."]] as const) {
  test(`contacto com erro ${status}: explica e mantém o texto`, async ({ page }) => {
    await page.route("**/api/**", (r) => r.fulfill({ json: [] }));
    await page.route("**/api/contacts", (r) => r.fulfill({ status, json: { error: "x" } }));
    await page.goto("/contactos");
    const message = "Gostava de marcar um concerto em Lisboa.";
    await page.locator("input[name=name]").fill("Ana Silva");
    await page.locator("input[name=email]").fill("ana@exemplo.pt");
    await page.locator("textarea[name=message]").fill(message);
    await page.locator("form button[type=submit]").click();
    await expect(page.getByText(text, { exact: true }).first()).toBeVisible();
    await expect(page.locator("textarea[name=message]")).toHaveValue(message);
  });
}

test("os comentários pedem só os da notícia aberta", async ({ page }) => {
  const asked: string[] = [];
  await page.route("**/api/**", (r) => r.fulfill({ json: [] }));
  await page.route("**/api/news", (r) => r.fulfill({ json: [{ id: "n1", title: "Título", content: "Texto", images: [], videoUrls: [], publishedAt: "2026-01-01" }] }));
  await page.route("**/api/comments?**", (r) => { asked.push(new URL(r.request().url()).search); return r.fulfill({ json: [{ id: "c1", userName: "Rui", comment: "Grande concerto!", createdAt: "2026-01-02", userTotalComments: 1 }] }); });
  await page.goto("/noticias/n1");
  await expect(page.getByText("Grande concerto!")).toBeVisible();
  expect(asked).toContain("?contentType=news&contentId=n1");
});
