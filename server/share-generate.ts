// Gera os textos de partilha que faltam (notícias antigas, ou idiomas que ficaram com o texto de recurso).
// Não mexe em idiomas que já têm textos gerados pela IA, nem em textos editados à mão.
import { asc, eq } from "drizzle-orm";
import { news } from "@shared/schema";
import { langCopySchema, mergeLangCopy, SHARE_LANGS, type ShareCopy } from "@shared/share";
import { db } from "./db";
import { generateLangCopy } from "./share-ai";

export type GenerateSummary = { news: number; generated: number; fallback: number; kept: number };

export async function generateMissingShareCopy(log: (line: string) => void = () => {}): Promise<GenerateSummary> {
  const items = await db.select().from(news).orderBy(asc(news.publishedAt));
  const summary: GenerateSummary = { news: items.length, generated: 0, fallback: 0, kept: 0 };
  for (const item of items) {
    let shareCopy: ShareCopy = { ...(item.shareCopy ?? {}) };
    let changed = false;
    for (const lang of SHARE_LANGS) {
      const saved = shareCopy[lang];
      if (saved && !saved.fallback) {
        summary.kept++;
        continue;
      }
      // Um idioma de cada vez, como no painel.
      const result = await generateLangCopy(item, lang);
      shareCopy = { ...shareCopy, [lang]: langCopySchema.parse(mergeLangCopy(saved, result.copy)) };
      changed = true;
      if (result.fallback) summary.fallback++;
      else summary.generated++;
      log(`${item.title.slice(0, 40)} [${lang}] ${result.fallback ? `recurso (${result.reason})` : "gerado"}`);
    }
    if (changed) await db.update(news).set({ shareCopy, shareCopyUpdatedAt: new Date() }).where(eq(news.id, item.id));
  }
  return summary;
}
