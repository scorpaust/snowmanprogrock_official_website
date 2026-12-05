import type { Express } from "express";
import { routes, supportedLanguages } from "../../client/src/lib/routes";
import { PRIVATE_KEYS } from "../../client/src/lib/meta-html";
import { storage } from "../storage";

const PAGES = ["home", "band", "news", "events", "gallery", "contact", "store", "privacy", "terms"] as const;

// Lista para os motores de pesquisa: páginas, notícias e produtos à venda, nos cinco idiomas.
export function registerSitemapRoutes(app: Express) {
  app.get("/sitemap.xml", async (_req, res, next) => {
    try {
      const site = (process.env.SITE_URL || "https://www.snowmanprogrock.com").replace(/\/$/, "");
      const paths = new Set<string>();
      for (const lang of supportedLanguages) {
        for (const page of PAGES) if (!PRIVATE_KEYS.includes(page)) paths.add(routes[page](lang));
        for (const n of await storage.getAllNews()) paths.add(routes.newsDetail(lang, n.id));
        for (const p of await storage.getActiveProducts()) paths.add(routes.product(lang, p.id));
      }
      const body = Array.from(paths).map((p) => `  <url><loc>${site}${p}</loc></url>`).join("\n");
      res.type("application/xml").set("Cache-Control", "public, max-age=3600")
        .send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`);
    } catch (error) {
      next(error);
    }
  });
}
