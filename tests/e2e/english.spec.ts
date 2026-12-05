import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { mockApi } from "./fixtures";

// Todos os textos portugueses da interface que são diferentes da versão inglesa.
function portugueseOnly(): string[] {
  const walk = (d: string): string[] => readdirSync(d).flatMap((n) => {
    const p = path.join(d, n);
    return statSync(p).isDirectory() ? (["admin", "ui"].includes(n) ? [] : walk(p)) : /\.tsx?$/.test(n) ? [p] : [];
  });
  const words = new Set<string>();
  for (const f of walk("client/src")) {
    for (const m of readFileSync(f, "utf8").matchAll(/pt:\s*"([^"]{4,})"[^{}]*?en:\s*"([^"]*)"/g)) {
      if (m[1] !== m[2] && !/^[/:]|^pt[-_]/.test(m[1])) words.add(m[1]);
    }
  }
  return Array.from(words);
}

test("percurso completo em inglês sem texto da interface em português", async ({ page }) => {
  test.setTimeout(120000);
  const pt = portugueseOnly();
  expect(pt.length).toBeGreaterThan(100);
  await mockApi(page, { "/api/shop/config": { open: true, shippingRates: [{ country: "PT", amount: 400 }] } });
  await page.addInitScript(() => localStorage.setItem("language", "en"));
  const found: string[] = [];
  for (const p of ["/", "/band", "/news", "/news/n1", "/events", "/gallery", "/store", "/store/product/p1", "/contact", "/auth", "/privacy", "/terms-of-sale", "/news/missing/page"]) {
    await page.goto(p);
    await page.waitForLoadState("networkidle");
    const text = await page.locator("body").innerText();
    for (const w of pt) if (text.includes(w)) found.push(`${p}: ${w}`);
  }
  expect(found).toEqual([]);
});
