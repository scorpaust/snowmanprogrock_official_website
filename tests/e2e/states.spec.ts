import { expect, test } from "@playwright/test";
import { data, mockApi } from "./fixtures";

const PAGES: { path: string; api: string; content: string }[] = [
  { path: "/noticias", api: "/api/news", content: "Concerto em Lisboa" },
  { path: "/eventos", api: "/api/events", content: "Uma Viagem Pelo Som" },
  { path: "/galeria", api: "/api/gallery", content: "Ao vivo" },
  { path: "/loja", api: "/api/products", content: "In a Better Place" },
  { path: "/banda", api: "/api/band-members", content: "Pedro Fernandes" },
  { path: "/noticias/n2", api: "/api/news", content: "Concerto em Lisboa" },
];
const EMPTY = /Nenhum|Ainda não|Não há|não encontrad|Sem eventos|em breve/i;

for (const p of PAGES) {
  test(`${p.path}: API lenta não mostra "sem conteúdo" antes do tempo`, async ({ page }) => {
    await mockApi(page);
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    await page.route(`**${p.api}`, async (r) => { await gate; return r.fulfill({ json: data[p.api] }); });
    await page.goto(p.path);
    await page.waitForTimeout(800);
    await expect(page.locator("main")).not.toContainText(EMPTY);
    await expect(page.getByTestId("state-error")).toHaveCount(0);
    release();
    await expect(page.locator("main")).toContainText(p.content);
  });

  test(`${p.path}: erro explica e "Tentar de novo" resolve`, async ({ page }) => {
    await mockApi(page);
    let fail = true;
    await page.route(`**${p.api}`, (r) => (fail ? r.fulfill({ status: 500, json: { error: "x" } }) : r.fulfill({ json: data[p.api] })));
    await page.goto(p.path);
    await expect(page.getByTestId("state-error")).toBeVisible();
    fail = false;
    await page.getByTestId("button-retry").click();
    await expect(page.locator("main")).toContainText(p.content);
  });
}

for (const [path, api] of [["/noticias", "/api/news"], ["/eventos", "/api/events"], ["/loja", "/api/products"], ["/banda", "/api/band-members"]]) {
  test(`${path}: sem dados mostra uma mensagem clara`, async ({ page }) => {
    await mockApi(page, { [api]: [] });
    await page.goto(path);
    await expect(page.locator("main")).toContainText(EMPTY);
  });
}

test("endereço inexistente mostra a página 404 traduzida", async ({ page }) => {
  await mockApi(page);
  await page.goto("/news/nada/mais");
  await expect(page.getByTestId("text-not-found")).toBeVisible();
});
