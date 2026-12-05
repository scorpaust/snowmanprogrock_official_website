import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

// Pede logo as letras mais usadas: o texto não muda de tamanho quando elas chegam.
const PRELOAD_FONTS = [/montserrat-latin-400-normal.*.woff2$/, /poppins-latin-800-normal.*.woff2$/, /poppins-latin-600-normal.*.woff2$/];
const preloadFonts = (): Plugin => ({
  name: "preload-fonts",
  transformIndexHtml: {
    order: "post",
    handler(_html, ctx) {
      const files = Object.keys(ctx.bundle ?? {}).filter((f) => PRELOAD_FONTS.some((re) => re.test(f)));
      return files.map((f) => ({ tag: "link", injectTo: "head-prepend" as const, attrs: { rel: "preload", as: "font", type: "font/woff2", href: "/" + f, crossorigin: "" } }));
    },
  },
});

export default defineConfig({
  plugins: [react(), preloadFonts()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "client", "src"),
      "@shared": path.resolve(import.meta.dirname, "shared"),
      "@assets": path.resolve(import.meta.dirname, "attached_assets"),
    },
  },
  root: path.resolve(import.meta.dirname, "client"),
  build: {
    outDir: path.resolve(import.meta.dirname, "dist/public"),
    emptyOutDir: true,
  },
  // Só para os testes no browser (tests/e2e/images.spec.ts).
  preview: { allowedHosts: ["snowman.test"] },
  server: {
    fs: {
      strict: true,
      deny: ["**/.*"],
    },
  },
});
