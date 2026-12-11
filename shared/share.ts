// Partilha das notícias nas redes sociais: forma dos textos, limites de cada rede,
// texto de recurso (sem IA) e escolha da imagem de partilha. Usado pelo site e pelo servidor.
import { z } from "zod";

export const SHARE_LANGS = ["pt", "en", "fr", "es", "de"] as const;
export type ShareLang = (typeof SHARE_LANGS)[number];
export const PLATFORMS = ["facebook", "x", "instagram", "linkedin"] as const;
export type Platform = (typeof PLATFORMS)[number];

// O X conta qualquer endereço como 23 caracteres.
export const X_URL_LENGTH = 23;
export const LIMITS: Record<Platform, { chars: number; hashtags: number }> = {
  x: { chars: 280, hashtags: 3 },
  instagram: { chars: 2200, hashtags: 15 },
  facebook: { chars: 1300, hashtags: 5 },
  linkedin: { chars: 1300, hashtags: 5 },
};

export const sharePostSchema = z.object({
  text: z.string().trim().min(1).max(2200),
  hashtags: z.array(z.string().max(60)).max(30),
  edited: z.boolean().default(false),
});
export type SharePost = z.infer<typeof sharePostSchema>;

export const shareMetaSchema = z.object({
  title: z.string().trim().min(1).max(100),
  description: z.string().trim().min(1).max(300),
});

export const langCopySchema = z.object({
  facebook: sharePostSchema,
  x: sharePostSchema,
  instagram: sharePostSchema,
  linkedin: sharePostSchema,
  meta: shareMetaSchema,
  // Impressão digital do título e do conteúdo usados na geração.
  source: z.string().max(64).optional(),
  // true quando o texto foi montado sem IA.
  fallback: z.boolean().optional(),
});
export type LangCopy = z.infer<typeof langCopySchema>;

export const shareCopySchema = z.object(
  Object.fromEntries(SHARE_LANGS.map((l) => [l, langCopySchema.optional()])) as Record<ShareLang, z.ZodOptional<typeof langCopySchema>>,
).strict();
export type ShareCopy = z.infer<typeof shareCopySchema>;

// Campos de uma notícia que a partilha usa.
export type ShareNews = {
  id: string;
  title: string;
  content: string;
  images?: string[] | null;
  videoUrls?: string[] | null;
  shareImage?: string | null;
  shareCopy?: ShareCopy | null;
  publishedAt?: string | Date | null;
} & Partial<Record<`title${"En" | "Fr" | "Es" | "De"}` | `content${"En" | "Fr" | "Es" | "De"}`, string | null>>;

const SUFFIX: Record<ShareLang, "" | "En" | "Fr" | "Es" | "De"> = { pt: "", en: "En", fr: "Fr", es: "Es", de: "De" };

export function newsText(news: ShareNews, lang: ShareLang): { title: string; content: string; translated: boolean } {
  const s = SUFFIX[lang];
  const title = s ? news[`title${s}`] : news.title;
  const content = s ? news[`content${s}`] : news.content;
  // Como na página: cada campo traduzido é usado quando existe.
  const translated = lang === "pt" || Boolean(title?.trim() && content?.trim());
  return { title: title?.trim() || news.title, content: content?.trim() || news.content, translated };
}

export {
  carouselImages, DEFAULT_SHARE_IMAGE, firstVideoId, shareImageFor, youtubeId, youtubeThumb, youtubeUrl, type ShareImage,
} from "./share-media";
import { firstVideoId } from "./share-media";

// --- Contagem e limites ----------------------------------------------------

const chars = (s: string) => Array.from(s);
// O X conta emojis e caracteres fora do plano básico como 2.
const weight = (c: string) => (c.codePointAt(0)! > 0xffff || /\p{Extended_Pictographic}/u.test(c) ? 2 : 1);

export function textLength(s: string, platform: Platform): number {
  return platform === "x" ? chars(s).reduce((n, c) => n + weight(c), 0) : chars(s).length;
}

export function normalizeHashtags(tags: string[], max: number): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of tags) {
    const body = raw.normalize("NFC").replace(/^#+/, "").replace(/[^\p{L}\p{N}_]/gu, "");
    if (!body || /^\d+$/.test(body)) continue;
    const key = body.toLocaleLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(`#${body}`);
    if (out.length === max) break;
  }
  return out;
}

// Texto final de uma publicação (sem o endereço, que vai à parte no X e no Facebook/LinkedIn).
export const composePost = (post: Pick<SharePost, "text" | "hashtags">) =>
  post.hashtags.length ? `${post.text.trim()}\n\n${post.hashtags.join(" ")}` : post.text.trim();

// Comprimento que conta para o limite da rede (no X soma o endereço).
export function postLength(post: Pick<SharePost, "text" | "hashtags">, platform: Platform, extraUrls = 1): number {
  const own = textLength(composePost(post), platform);
  return platform === "x" ? own + extraUrls * (X_URL_LENGTH + 1) : own;
}

export function checkPost(post: Pick<SharePost, "text" | "hashtags">, platform: Platform, extraUrls = 1) {
  const length = postLength(post, platform, extraUrls);
  const limit = LIMITS[platform].chars;
  const tooManyTags = post.hashtags.length > LIMITS[platform].hashtags;
  return { length, limit, ok: length <= limit && !tooManyTags && post.text.trim().length > 0, tooManyTags };
}

function cut(text: string, max: number, platform: Platform): string {
  if (textLength(text, platform) <= max) return text;
  const out: string[] = [];
  let n = 1; // reticências
  for (const c of chars(text)) {
    const w = platform === "x" ? weight(c) : 1;
    if (n + w > max) break;
    n += w;
    out.push(c);
  }
  const s = out.join("");
  const space = s.lastIndexOf(" ");
  return `${(space > s.length * 0.6 ? s.slice(0, space) : s).trimEnd()}…`;
}

// Põe uma publicação dentro dos limites: limpa hashtags e corta o texto se preciso.
// O X conta com 2 endereços quando se partilha um vídeo (vídeo e notícia).
export function fitPost(post: SharePost, platform: Platform, extraUrls = 1): SharePost {
  const hashtags = normalizeHashtags(post.hashtags, LIMITS[platform].hashtags);
  const tagsLen = hashtags.length ? textLength(`\n\n${hashtags.join(" ")}`, platform) : 0;
  const urls = platform === "x" ? extraUrls * (X_URL_LENGTH + 1) : 0;
  const room = LIMITS[platform].chars - tagsLen - urls;
  return { ...post, hashtags, text: cut(post.text.trim(), room, platform) };
}

export function fitLangCopy(copy: LangCopy): LangCopy {
  const out = { ...copy, meta: { title: cut(copy.meta.title.trim(), 100, "facebook"), description: cut(copy.meta.description.trim(), 300, "facebook") } };
  for (const p of PLATFORMS) out[p] = fitPost(copy[p], p, p === "x" ? 2 : 1);
  return out;
}

// --- Texto de recurso, sem IA -----------------------------------------------

export const BASE_HASHTAGS: Record<ShareLang, string[]> = {
  pt: ["#Snowman", "#ProgRock", "#RockProgressivo", "#MúsicaPortuguesa"],
  en: ["#Snowman", "#ProgRock", "#ProgressiveRock", "#PortugueseMusic"],
  fr: ["#Snowman", "#ProgRock", "#RockProgressif", "#MusiquePortugaise"],
  es: ["#Snowman", "#ProgRock", "#RockProgresivo", "#MúsicaPortuguesa"],
  de: ["#Snowman", "#ProgRock", "#ProgressiveRock", "#MusikAusPortugal"],
};

const CTA: Record<ShareLang, { read: string; bio: string; video: string }> = {
  pt: { read: "Lê a notícia completa no site da banda.", bio: "Link na bio.", video: "Vê o vídeo completo pelo link na bio." },
  en: { read: "Read the full story on the band's website.", bio: "Link in bio.", video: "Watch the full video via the link in bio." },
  fr: { read: "Lisez l'article complet sur le site du groupe.", bio: "Lien dans la bio.", video: "Regardez la vidéo complète via le lien dans la bio." },
  es: { read: "Lee la noticia completa en la web de la banda.", bio: "Enlace en la bio.", video: "Mira el vídeo completo en el enlace de la bio." },
  de: { read: "Die ganze Nachricht gibt es auf der Website der Band.", bio: "Link in der Bio.", video: "Das ganze Video gibt es über den Link in der Bio." },
};

function summary(content: string, max: number): string {
  const flat = content.replace(/\s+/g, " ").trim();
  if (flat.length <= max) return flat;
  const sentences = flat.match(/[^.!?…]+[.!?…]+/g) ?? [];
  let out = "";
  for (const s of sentences) {
    if ((out + s).length > max) break;
    out += s;
  }
  return out.trim() || cut(flat, max, "facebook");
}

export const sourceKey = (news: ShareNews, lang: ShareLang): string => {
  const { title, content } = newsText(news, lang);
  // FNV-1a de 32 bits: chega para saber se o texto mudou, e funciona no browser e no servidor.
  let h = 0x811c9dc5;
  for (const c of `${lang}\u0000${title}\u0000${content}`) {
    h ^= c.codePointAt(0)!;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
};

export function fallbackLangCopy(news: ShareNews, lang: ShareLang): LangCopy {
  const { title, content } = newsText(news, lang);
  const hasVideo = Boolean(firstVideoId(news));
  const tags = BASE_HASHTAGS[lang];
  const cta = CTA[lang];
  const short = summary(content, 180);
  const long = summary(content, 600);
  return fitLangCopy({
    x: { text: `${title} — ${short}`, hashtags: tags.slice(0, 2), edited: false },
    facebook: { text: `${title}\n\n${long}\n\n${cta.read}`, hashtags: tags.slice(0, 3), edited: false },
    linkedin: { text: `${title}\n\n${long}\n\n${cta.read}`, hashtags: tags.slice(0, 3), edited: false },
    instagram: { text: `${title}\n\n${long}\n\n${hasVideo ? cta.video : cta.bio}`, hashtags: tags, edited: false },
    meta: { title, description: summary(content, 200) || title },
    source: sourceKey(news, lang),
    fallback: true,
  });
}

// Textos de um idioma, guardados ou de recurso.
export function langCopyFor(news: ShareNews, lang: ShareLang): LangCopy {
  return news.shareCopy?.[lang] ?? fallbackLangCopy(news, lang);
}

// Junta textos novos aos guardados, mantendo os que o administrador editou.
export function mergeLangCopy(saved: LangCopy | undefined, fresh: LangCopy): LangCopy {
  if (!saved) return fresh;
  const out = { ...fresh };
  for (const p of PLATFORMS) if (saved[p].edited) out[p] = saved[p];
  return out;
}
