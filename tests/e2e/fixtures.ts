import type { Page } from "@playwright/test";

// Dados parecidos com os do site, para as páginas terem conteúdo real nos testes.
const long = "Os Snowman criam paisagens sonoras intensas e emotivas, inspiradas por Pink Floyd, Genesis e Camel. ".repeat(3);
export const data: Record<string, unknown> = {
  "/api/news": [
    { id: "n1", title: "Snowman regressam ao estúdio para gravar o novo álbum", titleEn: "Snowman return to the studio", content: long, images: [], videoUrls: [], featured: 1, publishedAt: "2026-11-01T10:00:00Z" },
    { id: "n2", title: "Concerto em Lisboa", content: long, images: [], videoUrls: [], featured: 0, publishedAt: "2026-10-01T10:00:00Z" },
    { id: "n3", title: "Novo single: Another Cigarette", content: long, images: [], videoUrls: [], featured: 0, publishedAt: "2026-09-01T10:00:00Z" },
  ],
  "/api/events": [
    { id: "e1", title: "SNOWMAN – Uma Viagem Pelo Som", venue: "Cine Incrível", city: "Almada", country: "Portugal", eventDate: "2027-03-22T20:00:00Z", description: long, ticketLink: "https://bilhetes.exemplo.pt" },
    { id: "e2", title: "Concerto de apresentação", venue: "Musicbox", city: "Lisboa", country: "Portugal", eventDate: "2025-08-22T20:00:00Z", description: null, ticketLink: null },
  ],
  "/api/gallery": Array.from({ length: 6 }, (_, i) => ({ id: `g${i}`, type: i === 5 ? "video" : "photo", url: `/objects/uploads/00000000-0000-4000-8000-00000000000${i}`, thumbnail: null, caption: i % 2 ? "Ao vivo" : null })),
  "/api/band-members": [
    { id: "m1", name: "Pedro Fernandes", role: "Voz e guitarra", image: null, displayOrder: 1, isActive: 1 },
    { id: "m2", name: "Dinis Costa", role: "Teclados", image: null, displayOrder: 2, isActive: 1 },
  ],
  "/api/biography": { content: long, bandImage: null },
  "/api/categories": [{ id: "c1", name: "Discografia", slug: "discografia" }, { id: "c2", name: "Merchandise", slug: "merch" }],
  "/api/products": [
    { id: "p1", name: "In a Better Place - CD Físico", description: long, price: 1299, type: "physical", categoryId: "c1", images: [], stock: 4, isActive: 1, featured: 1, available: true },
    { id: "p2", name: "Inner Light (EP)", description: long, price: 499, type: "digital", categoryId: "c1", images: [], stock: 0, isActive: 1, featured: 0, available: false },
  ],
  "/api/spotify-settings": null,
  "/api/shop/config": { open: false, shippingRates: [] },
};

export async function mockApi(page: Page, over: Record<string, unknown> = {}) {
  const all = { ...data, ...over };
  await page.route("**/api/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/customer/me" || path === "/api/auth/me") return route.fulfill({ status: 401, json: { error: "x" } });
    if (path.startsWith("/api/products/")) return route.fulfill({ json: (all["/api/products"] as any[])[0] });
    return route.fulfill({ json: path in all ? all[path] : [] });
  });
  await page.route("**/objects/**", (r) => r.fulfill({ status: 404 }));
}

export const PUBLIC_PAGES = ["/", "/banda", "/noticias", "/noticias/n1", "/eventos", "/galeria", "/loja", "/loja/produto/p1", "/contactos", "/auth", "/privacidade", "/nao-existe"];
