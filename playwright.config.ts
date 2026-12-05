import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  // Poucos de cada vez: o servidor de testes é um só.
  workers: 3,
  expect: { timeout: 10000 },
  // O service worker tem testes próprios; aqui tapava as respostas simuladas.
  // Por defeito o visitante já respondeu aos cookies (recusou); consent.spec.ts testa a primeira visita.
  use: { baseURL: "http://127.0.0.1:4173", serviceWorkers: "block", storageState: "tests/e2e/consented.json", locale: "pt-PT" },
  webServer: {
    command: "npx vite preview --host 127.0.0.1 --port 4173 --strictPort",
    url: "http://127.0.0.1:4173",
    reuseExistingServer: false,
  },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
});
