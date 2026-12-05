// Grava as chaves do Stripe no Netlify sem as mostrar.
// Uso: node scripts/stripe-env.mjs teste     -> lê .env.stripe-teste.local, grava nas páginas de teste
//      node scripts/stripe-env.mjs producao  -> lê .env.stripe-producao.local, grava no site verdadeiro
// Nas páginas de teste também abre a loja (STORE_ENABLED e LEGAL_APPROVED). No site verdadeiro não mexe nisso.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const MODES = {
  teste: { file: ".env.stripe-teste.local", mode: "test", contexts: ["deploy-preview", "branch-deploy"], extra: { STORE_ENABLED: "true", LEGAL_APPROVED: "true" } },
  producao: { file: ".env.stripe-producao.local", mode: "live", contexts: ["production"], extra: {} },
};
const target = MODES[process.argv[2]];
if (!target) {
  console.error("Uso: node scripts/stripe-env.mjs teste | producao");
  process.exit(2);
}

const env = Object.fromEntries(readFileSync(target.file, "utf8").split(/\r?\n/)
  .filter((l) => /^[A-Z_]+=/.test(l))
  .map((l) => { const i = l.indexOf("="); return [l.slice(0, i), l.slice(i + 1).trim().replace(/^["']|["']$/g, "")]; }));
const m = target.mode;
const rules = {
  STRIPE_SECRET_KEY: new RegExp(`^(sk|rk[a-z]*)_${m}_[A-Za-z0-9_]+$`),
  STRIPE_PUBLIC_KEY: new RegExp(`^pk_${m}_[A-Za-z0-9_]+$`),
  STRIPE_WEBHOOK_SECRET: /^whsec_[A-Za-z0-9_]+$/,
};

const vars = { ...target.extra };
let ok = true;
for (const [k, re] of Object.entries(rules)) {
  const v = env[k] ?? "";
  if (re.test(v)) {
    console.log(`${k}: ok (${v.length} caracteres)`);
    vars[k] = v;
  } else {
    console.log(`${k}: ${v ? `formato inesperado, esperava uma chave de modo ${m}` : "vazio"}`);
    ok = false;
  }
}
if (!ok) {
  console.error("Nada foi gravado.");
  process.exit(1);
}

const netlify = process.platform === "win32" ? "netlify.cmd" : "netlify";
for (const ctx of target.contexts) {
  for (const [k, v] of Object.entries(vars)) {
    execFileSync(netlify, ["env:set", k, v, "--context", ctx, "--force"], { stdio: "ignore", shell: process.platform === "win32" });
  }
}
console.log(`Gravado em ${target.contexts.join(", ")}: ${Object.keys(vars).join(", ")}. Publica outra vez para entrar em vigor.`);
