export const supportedLanguages = ["pt", "en", "fr", "es", "de"] as const;

export type Language = (typeof supportedLanguages)[number];
export type PublicRouteKey =
  | "home"
  | "band"
  | "news"
  | "newsDetail"
  | "events"
  | "gallery"
  | "contact"
  | "store"
  | "product"
  | "checkout"
  | "order"
  | "auth"
  | "account"
  | "privacy"
  | "terms";

export const publicRouteKeys: PublicRouteKey[] = [
  "home",
  "band",
  "news",
  "newsDetail",
  "events",
  "gallery",
  "contact",
  "store",
  "product",
  "checkout",
  "order",
  "auth",
  "account",
  "privacy",
  "terms",
];

type RouteParams = {
  newsDetail: { id: string };
  product: { id: string };
  order: { orderId: string };
};

const routePatterns: Record<PublicRouteKey, Record<Language, string>> = {
  home: { pt: "/", en: "/", fr: "/", es: "/", de: "/" },
  band: { pt: "/banda", en: "/band", fr: "/groupe", es: "/banda", de: "/band" },
  news: { pt: "/noticias", en: "/news", fr: "/actualites", es: "/noticias", de: "/nachrichten" },
  newsDetail: { pt: "/noticias/:id", en: "/news/:id", fr: "/actualites/:id", es: "/noticias/:id", de: "/nachrichten/:id" },
  events: { pt: "/eventos", en: "/events", fr: "/evenements", es: "/eventos", de: "/veranstaltungen" },
  gallery: { pt: "/galeria", en: "/gallery", fr: "/galerie", es: "/galeria", de: "/galerie" },
  contact: { pt: "/contactos", en: "/contact", fr: "/contact", es: "/contacto", de: "/kontakt" },
  store: { pt: "/loja", en: "/store", fr: "/boutique", es: "/tienda", de: "/shop" },
  product: { pt: "/loja/produto/:id", en: "/store/product/:id", fr: "/boutique/produit/:id", es: "/tienda/producto/:id", de: "/shop/produkt/:id" },
  checkout: { pt: "/loja/checkout", en: "/store/checkout", fr: "/boutique/checkout", es: "/tienda/checkout", de: "/shop/kasse" },
  order: { pt: "/loja/pedido/:orderId", en: "/store/order/:orderId", fr: "/boutique/commande/:orderId", es: "/tienda/pedido/:orderId", de: "/shop/bestellung/:orderId" },
  auth: { pt: "/auth", en: "/auth", fr: "/connexion", es: "/autenticacion", de: "/anmeldung" },
  account: { pt: "/cliente", en: "/account", fr: "/compte", es: "/cuenta", de: "/konto" },
  privacy: { pt: "/privacidade", en: "/privacy", fr: "/confidentialite", es: "/privacidad", de: "/datenschutz" },
  terms: { pt: "/condicoes-de-venda", en: "/terms-of-sale", fr: "/conditions-de-vente", es: "/condiciones-de-venta", de: "/agb" },
};

export const isLanguage = (value: string | null | undefined): value is Language =>
  supportedLanguages.includes(value as Language);

export const normalizeLanguage = (value: string | null | undefined): Language =>
  isLanguage(value) ? value : "pt";

const build = (key: PublicRouteKey, language: Language, params?: Record<string, string>) =>
  routePatterns[key][language].replace(/:([A-Za-z]+)/g, (_, name: string) =>
    encodeURIComponent(params?.[name] ?? "")
  );

export const routes = {
  home: (language: Language) => build("home", language),
  band: (language: Language) => build("band", language),
  news: (language: Language) => build("news", language),
  newsDetail: (language: Language, id: string) => build("newsDetail", language, { id }),
  events: (language: Language) => build("events", language),
  gallery: (language: Language) => build("gallery", language),
  contact: (language: Language) => build("contact", language),
  store: (language: Language) => build("store", language),
  product: (language: Language, id: string) => build("product", language, { id }),
  checkout: (language: Language) => build("checkout", language),
  order: (language: Language, orderId: string) => build("order", language, { orderId }),
  auth: (language: Language) => build("auth", language),
  account: (language: Language) => build("account", language),
  privacy: (language: Language) => build("privacy", language),
  terms: (language: Language) => build("terms", language),
} satisfies Record<PublicRouteKey, (...args: any[]) => string>;

export const getRoutePatterns = (key: PublicRouteKey): string[] =>
  Array.from(new Set(supportedLanguages.map(language => routePatterns[key][language])));

export type RecognizedPublicRoute = {
  key: PublicRouteKey;
  params: Partial<RouteParams["newsDetail"] & RouteParams["product"] & RouteParams["order"]>;
  languages: Language[];
};

const routeKeysBySpecificity = [...publicRouteKeys].sort(
  (a, b) => routePatterns[b].pt.length - routePatterns[a].pt.length
);

const matchPattern = (pattern: string, pathname: string) => {
  const names: string[] = [];
  const expression = pattern
    .split("/")
    .map(part => {
      if (part.startsWith(":")) {
        names.push(part.slice(1));
        return "([^/]+)";
      }
      return part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    })
    .join("/");
  const match = pathname.match(new RegExp(`^${expression}/?$`));
  if (!match) return null;
  return Object.fromEntries(names.map((name, index) => {
    try {
      return [name, decodeURIComponent(match[index + 1])];
    } catch {
      return [name, match[index + 1]];
    }
  }));
};

export function recognizePublicPath(path: string): RecognizedPublicRoute | null {
  const pathname = path.split(/[?#]/, 1)[0] || "/";
  if (pathname.startsWith("/admin")) return null;

  for (const key of routeKeysBySpecificity) {
    const matches = supportedLanguages.flatMap(language => {
      const params = matchPattern(routePatterns[key][language], pathname);
      return params ? [{ language, params }] : [];
    });
    if (matches.length) {
      return {
        key,
        params: matches[0].params,
        languages: matches.map(match => match.language),
      };
    }
  }
  return null;
}

export function inferLanguageFromPath(path: string): Language | undefined {
  const match = recognizePublicPath(path);
  return match?.languages.length === 1 ? match.languages[0] : undefined;
}

export function translatePublicPath(path: string, targetLanguage: Language): string {
  if (path.split(/[?#]/, 1)[0].startsWith("/admin")) return path;
  const match = recognizePublicPath(path);
  if (!match) return path;

  const suffixIndex = path.search(/[?#]/);
  const suffix = suffixIndex >= 0 ? path.slice(suffixIndex) : "";
  const params = match.params;
  let translated: string;
  if (match.key === "newsDetail") translated = routes.newsDetail(targetLanguage, params.id ?? "");
  else if (match.key === "product") translated = routes.product(targetLanguage, params.id ?? "");
  else if (match.key === "order") translated = routes.order(targetLanguage, params.orderId ?? "");
  else translated = build(match.key, targetLanguage);
  return translated + suffix;
}