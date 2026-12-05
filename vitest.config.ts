import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "client/src"),
      "@shared": path.resolve(import.meta.dirname, "shared"),
    },
  },
  // Cada ficheiro arranca um Postgres em memória: poucos de cada vez, com tempo de sobra.
  test: { include: ["tests/unit/**/*.test.ts"], testTimeout: 60000, hookTimeout: 180000, maxWorkers: 3 },
});
