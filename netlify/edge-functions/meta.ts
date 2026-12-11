import type { Config, Context } from "@netlify/edge-functions";
import { PRIVATE_KEYS, renderMeta, resolveMeta } from "../../client/src/lib/meta-html.ts";
import { recognizePublicPath } from "../../client/src/lib/routes.ts";

// Dá a cada página o título, a descrição e a imagem certos, e o estado 404 quando não existe.
export default async (request: Request, context: Context) => {
  const url = new URL(request.url);
  const response = await context.next();
  if (!response.headers.get("content-type")?.includes("text/html")) return response;
  const site = Netlify.env.get("SITE_URL") || url.origin;
  try {
    const meta = await resolveMeta(url.pathname, site, async (path) => {
      const res = await fetch(new URL(path, url.origin), { headers: { accept: "application/json" } });
      return res.ok ? res.json() : null;
    }, url.search);
    const key = recognizePublicPath(url.pathname)?.key;
    let html = renderMeta(await response.text(), meta, !!key && PRIVATE_KEYS.includes(key));
    // Página inicial: o browser começa logo a buscar a foto de fundo (os mesmos tamanhos que a página pede).
    if (key === "home") {
      const bio = await fetch(new URL("/api/biography", url.origin)).then((r) => (r.ok ? r.json() : null)).catch(() => null);
      const src = typeof bio?.bandImage === "string" && bio.bandImage.startsWith("/objects/") ? bio.bandImage : null;
      if (src) {
        const at = (w: number) => `/.netlify/images?url=${encodeURIComponent(src)}&amp;w=${w}&amp;q=80`;
        const link = `<link rel="preload" as="image" fetchpriority="high" imagesrcset="${[400, 800, 1600].map((w) => `${at(w)} ${w}w`).join(", ")}" imagesizes="100vw">`;
        html = html.replace("</head>", `    ${link}
  </head>`);
      }
    }
    const headers = new Headers(response.headers);
    headers.delete("content-length");
    return new Response(html, { status: meta.status, headers });
  } catch {
    // Se a base falhar, sai a página com os dados gerais do site.
    return response;
  }
};

export const config: Config = {
  path: "/*",
  excludedPath: ["/api/*", "/objects/*", "/assets/*", "/.netlify/*", "/admin", "/admin/*", "/sitemap.xml", "/robots.txt", "/*.*"],
};
