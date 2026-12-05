import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import { checkoutText } from "../../client/src/lib/checkout-text";
import { consentText } from "../../client/src/lib/consent";
import { legalText, legalTitles } from "../../client/src/lib/legal-text";
import { uiText } from "../../client/src/lib/ui-text";

const LANGS = ["pt", "en", "fr", "es", "de"];
const files = (dir: string): string[] => readdirSync(dir).flatMap((n) => {
  const p = path.join(dir, n);
  return statSync(p).isDirectory() ? (n === "admin" || n === "ui" ? [] : files(p)) : /\.tsx?$/.test(n) ? [p] : [];
});
// O painel é só em português, de propósito.
const ADMIN_ONLY = ["AdminLayout.tsx", "ShippingRates.tsx"];
const PUBLIC = files("client/src").filter((f) => !ADMIN_ONLY.includes(path.basename(f)));

// Todas as chaves de um objeto de textos, em profundidade.
const keys = (o: unknown, prefix = ""): string[] => (o && typeof o === "object"
  ? Object.entries(o).flatMap(([k, v]) => (typeof v === "function" ? [`${prefix}${k}`] : keys(v, `${prefix}${k}.`)))
  : [prefix.slice(0, -1)]);

it.each(Object.entries({ uiText, checkoutText, consentText, legalTitles, legalText }))("%s tem as mesmas chaves nos cinco idiomas", (_n, dict) => {
  const base = keys((dict as any).pt).sort();
  for (const lang of LANGS) expect(keys((dict as any)[lang]).sort(), lang).toEqual(base);
});

it("as traduções dentro das páginas têm sempre os cinco idiomas", () => {
  const missing: string[] = [];
  for (const file of PUBLIC) {
    const src = readFileSync(file, "utf8");
    // Objetos de uma linha: { pt: "...", en: "...", ... }
    for (const m of src.matchAll(/\{\s*pt:\s*(["'`])((?:\.|(?!\1).)*)\1[^{}]*\}/g)) {
      const absent = LANGS.filter((l) => ![" ", "{", ","].some((c) => m[0].includes(`${c}${l}:`)));
      if (absent.length) missing.push(`${path.basename(file)}: "${m[2].slice(0, 40)}" sem ${absent.join(", ")}`);
    }
  }
  expect(missing).toEqual([]);
});

it("as páginas públicas não têm texto português fixo fora das traduções", () => {
  const found: string[] = [];
  for (const file of PUBLIC) {
    const lines = readFileSync(file, "utf8").split("\n");
    lines.forEach((line, i) => {
      // Texto entre etiquetas JSX com letras portuguesas, sem ser uma tradução.
      const jsx = line.match(/>\s*([^<>{}]*[ãõçáéíóúâêô][^<>{}]*)\s*</i);
      if (jsx && /[A-Za-z]/.test(jsx[1])) found.push(`${path.basename(file)}:${i + 1} ${jsx[1].trim().slice(0, 50)}`);
      const attr = line.match(/(?:title|placeholder|aria-label|alt)="([^"]*[ãõçáéíóúâêô][^"]*)"/i);
      if (attr) found.push(`${path.basename(file)}:${i + 1} ${attr[1].slice(0, 50)}`);
    });
  }
  expect(found).toEqual([]);
});
