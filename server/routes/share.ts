// Textos de partilha das notícias: geração com IA (um idioma por pedido) e edição no painel.
import type { Express, NextFunction, Request, Response } from "express";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { news } from "@shared/schema";
import {
  checkPost, fallbackLangCopy, langCopySchema, mergeLangCopy, normalizeHashtags, PLATFORMS, SHARE_LANGS, sourceKey,
  type LangCopy, type ShareCopy, type ShareLang,
} from "@shared/share";
import { requireAuth } from "../auth";
import { db } from "../db";
import { takeHit } from "../security";
import { generateLangCopy } from "../share-ai";

export const SHARE_LIMIT = { name: "share-ai", limit: 30, seconds: 60 * 60 };

const langParam = z.enum(SHARE_LANGS);
const editSchema = z.object({
  lang: langParam,
  posts: z.object(Object.fromEntries(PLATFORMS.map((p) => [p, z.object({ text: z.string().trim().min(1).max(2200), hashtags: z.array(z.string().max(60)).max(30) }).optional()]))).strict().default({}),
  meta: z.object({ title: z.string().trim().min(1).max(100), description: z.string().trim().min(1).max(300) }).optional(),
}).strict();

const safe = (fn: (req: Request, res: Response) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) =>
  fn(req, res).catch(next);

async function saveLang(id: string, current: ShareCopy | null, lang: ShareLang, copy: LangCopy) {
  const shareCopy: ShareCopy = { ...(current ?? {}), [lang]: langCopySchema.parse(copy) };
  await db.update(news).set({ shareCopy, shareCopyUpdatedAt: new Date() }).where(eq(news.id, id));
  return shareCopy;
}

export function registerShareRoutes(app: Express) {
  // Gera os textos de um idioma. Mantém os textos editados à mão.
  // Sem ?force=1, não volta a gerar quando o título e o conteúdo não mudaram.
  app.post("/api/admin/news/:id/share-copy/:lang", requireAuth, safe(async (req, res) => {
    const lang = langParam.safeParse(req.params.lang);
    if (!lang.success) return res.status(400).json({ error: "invalid_lang" });
    const [item] = await db.select().from(news).where(eq(news.id, req.params.id));
    if (!item) return res.status(404).json({ error: "News not found" });

    const saved = item.shareCopy?.[lang.data];
    const force = req.query.force === "1";
    if (!force && saved && !saved.fallback && saved.source === sourceKey(item, lang.data)) {
      return res.json({ lang: lang.data, copy: saved, fallback: false, skipped: true });
    }
    if (!(await takeHit(SHARE_LIMIT.name, res.locals.user.id, SHARE_LIMIT.limit, SHARE_LIMIT.seconds))) {
      return res.status(429).json({ error: "rate_limited", message: "Limite de 30 gerações por hora atingido. Tenta mais tarde." });
    }
    const result = await generateLangCopy(item, lang.data);
    const copy = mergeLangCopy(saved, result.copy);
    await saveLang(item.id, item.shareCopy, lang.data, copy);
    res.json({ lang: lang.data, copy, fallback: result.fallback, reason: result.reason });
  }));

  // Edição manual: cada texto tem de caber no limite da sua rede; não se corta nada sem avisar.
  app.put("/api/admin/news/:id/share-copy", requireAuth, safe(async (req, res) => {
    const input = editSchema.safeParse(req.body);
    if (!input.success) return res.status(400).json({ error: "invalid_share_copy", details: input.error.issues });
    const [item] = await db.select().from(news).where(eq(news.id, req.params.id));
    if (!item) return res.status(404).json({ error: "News not found" });

    const { lang, posts, meta } = input.data;
    const copy: LangCopy = structuredClone(item.shareCopy?.[lang] ?? fallbackLangCopy(item, lang));
    for (const p of PLATFORMS) {
      const raw = posts[p];
      const edit = raw && { text: raw.text, hashtags: normalizeHashtags(raw.hashtags, 30) };
      if (!edit) continue;
      const check = checkPost(edit, p, p === "x" ? 2 : 1);
      if (!check.ok) return res.status(400).json({ error: "over_limit", platform: p, length: check.length, limit: check.limit, tooManyTags: check.tooManyTags });
      copy[p] = { text: edit.text, hashtags: edit.hashtags, edited: true };
    }
    if (meta) copy.meta = meta;
    const shareCopy = await saveLang(item.id, item.shareCopy, lang, copy);
    res.json({ lang, copy: shareCopy[lang] });
  }));
}
