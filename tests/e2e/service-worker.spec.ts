import { readFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { expect, test } from "@playwright/test";

// Aqui o service worker tem de funcionar.
test.use({ serviceWorkers: "allow" });

// A versão antiga, do Replit, guardava tudo, incluindo a API.
// O ficheiro saiu do repositório na migração (fa1b2be): lê-se do commit anterior.
const OLD_SW = execSync("git show fa1b2be~1:public/sw.js").toString();

test("passa da versão antiga para a nova sem ciclo de recarregamentos e sem guardar a API", async ({ page }) => {
  let serveOld = true;
  await page.context().route("**/sw.js", (r) => r.fulfill({ contentType: "application/javascript", body: serveOld ? OLD_SW : readFileSync("dist/public/sw.js", "utf8") }));
  let news = 1;
  await page.context().route("**/api/**", (r) => r.fulfill({ json: r.request().url().endsWith("/api/news") ? [{ id: `n${news}`, title: `Notícia ${news}`, content: "c", images: [], featured: 0 }] : [] }));

  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.evaluate(() => fetch("/api/news"));
  await expect.poll(() => page.evaluate(async () => (await caches.keys()).join(","))).toContain("snowman-v4");

  // Publicação nova.
  serveOld = false;
  news = 2;
  let loads = 0;
  page.on("load", () => loads++);
  await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())!.update());
  // A cópia antiga, com a API, desaparece.
  await expect.poll(() => page.evaluate(async () => (await caches.keys()).join(",")), { timeout: 15000 }).not.toContain("snowman-v4");
  await page.waitForTimeout(2000);
  expect(loads).toBe(0);

  await page.reload();
  await page.reload();
  const api = await page.evaluate(async () => (await (await fetch("/api/news")).json())[0].title);
  expect(api).toBe("Notícia 2");
  const cached = await page.evaluate(async () => {
    const urls: string[] = [];
    for (const name of await caches.keys()) for (const req of await (await caches.open(name)).keys()) urls.push(new URL(req.url).pathname);
    return urls;
  });
  expect(cached.length).toBeGreaterThan(0);
  expect(cached.every((u) => u.startsWith("/assets/"))).toBe(true);
});
