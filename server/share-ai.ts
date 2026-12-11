// Gera com a IA (Claude) os textos de partilha de uma notícia, um idioma de cada vez.
// Qualquer falha devolve os textos de recurso: a partilha nunca fica sem texto.
import Anthropic from "@anthropic-ai/sdk";
import { jsonSchemaOutputFormat } from "@anthropic-ai/sdk/helpers/json-schema";
import { z } from "zod";
import {
  BASE_HASHTAGS, fallbackLangCopy, firstVideoId, fitLangCopy, newsText, sourceKey,
  type LangCopy, type ShareLang, type ShareNews,
} from "@shared/share";

export const SHARE_MODEL = "claude-opus-5-5";
const TIMEOUT_MS = 45_000;

const LANGUAGE_NAME: Record<ShareLang, string> = {
  pt: "European Portuguese (pt-PT)", en: "English", fr: "French", es: "Spanish (Spain)", de: "German",
};

// Fixo e igual em todos os pedidos, para aproveitar a cache.
const SYSTEM = `You write social media posts for Snowman, a progressive rock band from Almada, Portugal.
You receive one news item from the band's website and a target language. Write ready-to-publish posts for that news item, entirely in the target language, even when the news text is in another language.

For each network:
- facebook: warm and conversational, 2-4 short paragraphs, opens with a strong hook, ends with an invitation to read the full story on the website. At most 900 characters. 3-5 hashtags.
- x: one punchy sentence or two that make people click. At most 200 characters of text (the link is added separately). 1-3 hashtags.
- instagram: an engaging caption with a hook in the first line, a few short paragraphs, line breaks, and at most 3 emojis. Instagram posts cannot contain clickable links: invite people to use the link in bio. If the news has a video, say the full video is available via the link in bio. At most 1200 characters. 8-15 hashtags mixing the band, the genre, the country and the specific topic.
- linkedin: professional but human, focused on the artistic work, the release or the event, with a clear takeaway. At most 900 characters. 3-5 hashtags.
- meta: the link preview shown by Facebook and LinkedIn. title: at most 70 characters, attention-grabbing, no hashtags. description: at most 200 characters, a teaser summary, no hashtags.

Rules:
- Use only facts present in the news item. Never invent dates, venues, prices, names, quotes or links.
- Do not put hashtags inside the text fields; return them only in the hashtags arrays, without spaces.
- Always include the band's base hashtags provided in the request among the hashtags.
- Do not use quotation marks around the whole post. Do not add the website address.`;

const POST = {
  type: "object",
  properties: { text: { type: "string" }, hashtags: { type: "array", items: { type: "string" } } },
  required: ["text", "hashtags"],
  additionalProperties: false,
} as const;

const OUTPUT = jsonSchemaOutputFormat({
  type: "object",
  properties: {
    facebook: POST,
    x: POST,
    instagram: POST,
    linkedin: POST,
    meta: {
      type: "object",
      properties: { title: { type: "string" }, description: { type: "string" } },
      required: ["title", "description"],
      additionalProperties: false,
    },
  },
  required: ["facebook", "x", "instagram", "linkedin", "meta"],
  additionalProperties: false,
} as const);

// A resposta é validada outra vez com o zod do projeto.
const post = z.object({ text: z.string().trim().min(1), hashtags: z.array(z.string()) });
const answerSchema = z.object({
  facebook: post, x: post, instagram: post, linkedin: post,
  meta: z.object({ title: z.string().trim().min(1), description: z.string().trim().min(1) }),
});

export type ShareAiResult = { copy: LangCopy; fallback: boolean; reason?: "no_key" | "refusal" | "invalid" | "error" };

let client: Pick<Anthropic, "beta"> | null = null;
// Para os testes.
export function setShareAiClient(c: Pick<Anthropic, "beta"> | null) {
  client = c;
}
function getClient() {
  if (client) return client;
  if (!process.env.ANTHROPIC_API_KEY) return null;
  // Sem novas tentativas: o pedido tem de acabar dentro dos 60 s da função.
  return (client = new Anthropic({ timeout: TIMEOUT_MS, maxRetries: 0 }));
}

export async function generateLangCopy(news: ShareNews, lang: ShareLang): Promise<ShareAiResult> {
  const fallback = (reason: ShareAiResult["reason"]): ShareAiResult => ({ copy: fallbackLangCopy(news, lang), fallback: true, reason });
  const ai = getClient();
  if (!ai) return fallback("no_key");

  const { title, content, translated } = newsText(news, lang);
  // Só o conteúdo público da notícia: nunca dados de clientes, contas ou encomendas.
  const request = {
    targetLanguage: LANGUAGE_NAME[lang],
    baseHashtags: BASE_HASHTAGS[lang],
    newsTextLanguage: translated ? LANGUAGE_NAME[lang] : LANGUAGE_NAME.pt,
    title,
    content,
    publishedAt: news.publishedAt ? new Date(news.publishedAt).toISOString().slice(0, 10) : null,
    hasVideo: Boolean(firstVideoId(news)),
    photoCount: news.images?.length ?? 0,
  };

  try {
    const response = await ai.beta.messages.parse({
      model: SHARE_MODEL,
      max_tokens: 8000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: OUTPUT },
      system: SYSTEM,
      messages: [{ role: "user", content: JSON.stringify(request) }],
    });
    if (response.stop_reason === "refusal") return fallback("refusal");
    const parsed = answerSchema.safeParse(response.parsed_output);
    if (!parsed.success) return fallback("invalid");
    const a = parsed.data;
    const asPost = (p: { text: string; hashtags: string[] }) => ({ text: p.text, hashtags: p.hashtags, edited: false });
    const copy = fitLangCopy({
      facebook: asPost(a.facebook),
      x: asPost(a.x),
      // As hashtags da banda vão sempre à frente; o limite de cada rede corta o resto.
      instagram: { ...asPost(a.instagram), hashtags: [...BASE_HASHTAGS[lang], ...a.instagram.hashtags] },
      linkedin: asPost(a.linkedin),
      meta: a.meta,
      source: sourceKey(news, lang),
      fallback: false,
    });
    return { copy, fallback: false };
  } catch (error) {
    if (error instanceof Anthropic.APIError || error instanceof Anthropic.AnthropicError) {
      console.error(`share-ai ${lang}: ${error.name} ${(error as { status?: number }).status ?? ""}`);
      return fallback("error");
    }
    console.error(`share-ai ${lang}: ${(error as Error).message}`);
    return fallback("invalid");
  }
}

