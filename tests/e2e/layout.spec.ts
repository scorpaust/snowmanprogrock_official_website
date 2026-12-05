import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { mockApi, PUBLIC_PAGES } from "./fixtures";

for (const width of [360, 768, 1440]) {
  test(`nenhuma página sai de lado a ${width} píxeis`, async ({ page }) => {
    test.setTimeout(120000);
    await page.setViewportSize({ width, height: 900 });
    await mockApi(page);
    const problems: string[] = [];
    for (const path of PUBLIC_PAGES) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      const wide = await page.evaluate(() => {
        const max = document.documentElement.clientWidth;
        return Array.from(document.querySelectorAll("body *"))
          .filter((el) => {
            const r = el.getBoundingClientRect();
            return r.width > 0 && r.right > max + 1 && getComputedStyle(el).position !== "fixed" && !el.closest("[data-allow-overflow]");
          })
          .slice(0, 3)
          .map((el) => `${el.tagName.toLowerCase()}.${(el.className || "").toString().split(" ").slice(0, 3).join(".")}`);
      });
      if (wide.length) problems.push(`${path}: ${wide.join(", ")}`);
    }
    expect(problems).toEqual([]);
  });
}

test("as páginas públicas não têm problemas graves de acessibilidade nem de contraste", async ({ page }) => {
  test.setTimeout(240000);
  await mockApi(page);
  const problems: string[] = [];
  for (const path of PUBLIC_PAGES) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    for (const v of result.violations.filter((v) => v.impact === "serious" || v.impact === "critical")) {
      problems.push(`${path}: ${v.id} (${v.nodes.length}) ${v.nodes[0]?.target.join(" ")}`);
    }
  }
  expect(problems).toEqual([]);
});

test("a página inicial não descarrega o código do painel nem do pagamento", async ({ page }) => {
  await mockApi(page);
  const scripts: string[] = [];
  page.on("request", (r) => { if (r.url().endsWith(".js")) scripts.push(new URL(r.url()).pathname); });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  expect(scripts.filter((s) => /Management|Dashboard|Editor|Moderation|Login|Checkout|stripe/i.test(s))).toEqual([]);
});
