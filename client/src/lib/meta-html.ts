// Escreve título, descrição, imagem e endereço principal no HTML antes de sair do servidor.
// Usado pela Edge Function: as redes sociais não correm JavaScript.
import { recognizePublicPath, type Language, type PublicRouteKey } from "./routes.ts";
import { shareImageFor } from "../../../shared/share-media.ts";

export type PageMeta = { title: string; description: string; image: string; imageAlt: string; url: string; lang: Language; type: string; status: number };

const SITE = "Snowman";
const LOCALE: Record<Language, string> = { pt: "pt_PT", en: "en_US", fr: "fr_FR", es: "es_ES", de: "de_DE" };

const DEFAULT: Record<Language, { title: string; description: string }> = {
  pt: { title: "Snowman - Banda de Rock Progressivo de Portugal", description: "Snowman é uma banda de rock progressivo de Portugal. Descobre a nossa música, próximos concertos, notícias e loja oficial." },
  en: { title: "Snowman - Progressive Rock Band from Portugal", description: "Snowman is a progressive rock band from Portugal. Discover our music, upcoming shows, latest news and official store." },
  fr: { title: "Snowman - Groupe de Rock Progressif du Portugal", description: "Snowman est un groupe de rock progressif du Portugal. Découvrez notre musique, nos concerts, nos actualités et la boutique officielle." },
  es: { title: "Snowman - Banda de Rock Progresivo de Portugal", description: "Snowman es una banda de rock progresivo de Portugal. Descubre nuestra música, conciertos, noticias y tienda oficial." },
  de: { title: "Snowman - Progressive Rock Band aus Portugal", description: "Snowman ist eine Progressive-Rock-Band aus Portugal. Entdecken Sie unsere Musik, Konzerte, Nachrichten und den offiziellen Shop." },
};

const PAGE_TITLES: Partial<Record<PublicRouteKey, Record<Language, string>>> = {
  band: { pt: "A Banda", en: "The Band", fr: "Le Groupe", es: "La Banda", de: "Die Band" },
  news: { pt: "Notícias", en: "News", fr: "Actualités", es: "Noticias", de: "Nachrichten" },
  events: { pt: "Concertos", en: "Shows", fr: "Concerts", es: "Conciertos", de: "Konzerte" },
  gallery: { pt: "Galeria", en: "Gallery", fr: "Galerie", es: "Galería", de: "Galerie" },
  contact: { pt: "Contactos", en: "Contact", fr: "Contact", es: "Contacto", de: "Kontakt" },
  store: { pt: "Loja", en: "Store", fr: "Boutique", es: "Tienda", de: "Shop" },
  privacy: { pt: "Política de privacidade", en: "Privacy policy", fr: "Politique de confidentialité", es: "Política de privacidad", de: "Datenschutzerklärung" },
  terms: { pt: "Condições de venda", en: "Terms of sale", fr: "Conditions de vente", es: "Condiciones de venta", de: "Verkaufsbedingungen" },
};
const NOT_FOUND: Record<Language, string> = {
  pt: "Página não encontrada", en: "Page not found", fr: "Page introuvable", es: "Página no encontrada", de: "Seite nicht gefunden",
};
// Páginas pessoais: não aparecem nos motores de pesquisa.
export const PRIVATE_KEYS: PublicRouteKey[] = ["checkout", "order", "auth", "account"];

type Item = { [k: string]: unknown };
export type Fetch = (path: string) => Promise<Item | null>;

const pick = (item: Item, field: string, lang: Language) => {
  const suffix = lang === "pt" ? "" : lang[0].toUpperCase() + lang[1];
  return String((lang !== "pt" && item[`${field}${suffix}`]) || item[field] || "");
};
const short = (text: string) => (text.length > 160 ? `${text.slice(0, 157).trimEnd()}…` : text);

// Imagem de partilha em 1200×630, pela Image CDN quando é uma foto do site ou uma miniatura do YouTube.
function previewImage(site: string, src: string): string {
  if (src.startsWith("/objects/") || src.startsWith("https://i.ytimg.com/")) {
    return `${site}/.netlify/images?url=${encodeURIComponent(src)}&w=1200&h=630&fit=cover&fm=jpg`;
  }
  return src.startsWith("/") ? `${site}${src}` : src;
}

// `search` é a parte "?..." do endereço: `lang` escolhe o idioma quando o caminho serve vários (por exemplo /noticias).
export async function resolveMeta(path: string, site: string, fetchItem: Fetch, search = ""): Promise<PageMeta> {
  const match = recognizePublicPath(path);
  const asked = new URLSearchParams(search).get("lang") as Language | null;
  // O mesmo endereço pode servir dois idiomas (por exemplo /banda): sem indicação, fica o português.
  const lang: Language = asked && match?.languages.includes(asked)
    ? asked
    : match?.languages.includes("pt") ? "pt" : (match?.languages[0] ?? "pt");
  const base = { ...DEFAULT[lang], image: `${site}/social-preview.jpg`, imageAlt: DEFAULT[lang].title, url: `${site}${path}`, lang, type: "website", status: 200 };
  if (!match) return { ...base, title: `${NOT_FOUND[lang]} | ${SITE}`, status: 404 };
  if (match.key === "newsDetail") {
    const item = await fetchItem(`/api/news/${match.params.id}`);
    if (!item) return { ...base, title: `${NOT_FOUND[lang]} | ${SITE}`, status: 404 };
    // Título e resumo preparados para as redes, quando existem.
    const prepared = (item.shareCopy as Record<string, { meta?: { title?: string; description?: string } }> | undefined)?.[lang]?.meta;
    const title = prepared?.title || pick(item, "title", lang);
    const text = prepared?.description || pick(item, "content", lang);
    return {
      ...base,
      title: `${title} | ${SITE}`,
      description: short(text.replace(/\s+/g, " ").trim()) || base.description,
      image: previewImage(site, shareImageFor(item as Parameters<typeof shareImageFor>[0]).url),
      // A descrição da imagem é o título da notícia, no idioma do link.
      imageAlt: title,
      type: "article",
    };
  }
  if (match.key === "product") {
    const item = await fetchItem(`/api/products/${match.params.id}`);
    if (!item) return { ...base, title: `${NOT_FOUND[lang]} | ${SITE}`, status: 404 };
    const title = pick(item, "name", lang);
    const text = pick(item, "description", lang);
    const image = (item.images as string[] | undefined)?.[0];
    return {
      ...base,
      title: `${title} | ${SITE}`,
      description: short(text.replace(/\s+/g, " ").trim()) || base.description,
      image: image ? previewImage(site, image) : base.image,
      imageAlt: image ? title : base.imageAlt,
      type: "product",
    };
  }
  const page = PAGE_TITLES[match.key]?.[lang];
  return page ? { ...base, title: `${page} | ${SITE}` } : base;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function renderMeta(html: string, m: PageMeta, noindex = false): string {
  const set = (attr: "name" | "property", key: string, value: string) => {
    const re = new RegExp(`<meta ${attr}="${key.replace(/:/g, ":")}" content="[^"]*">`);
    const tag = `<meta ${attr}="${key}" content="${esc(value)}">`;
    html = re.test(html) ? html.replace(re, tag) : html.replace("</head>", `    ${tag}\n  </head>`);
  };
  html = html.replace(/<html lang="[^"]*"/, `<html lang="${m.lang}"`);
  html = html.replace(/<title>[^<]*<\/title>/, `<title>${esc(m.title)}</title>`);
  html = html.replace(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${esc(m.url)}">`);
  set("name", "description", m.description);
  set("property", "og:title", m.title);
  set("property", "og:description", m.description);
  set("property", "og:type", m.type);
  set("property", "og:image", m.image);
  set("property", "og:image:alt", m.imageAlt);
  set("name", "twitter:image:alt", m.imageAlt);
  set("property", "og:url", m.url);
  set("property", "og:locale", LOCALE[m.lang]);
  set("name", "twitter:title", m.title);
  set("name", "twitter:description", m.description);
  set("name", "twitter:image", m.image);
  if (noindex || m.status === 404) set("name", "robots", "noindex");
  return html;
}
