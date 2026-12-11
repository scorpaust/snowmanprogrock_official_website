import Anthropic from "@anthropic-ai/sdk";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { checkPost, PLATFORMS } from "@shared/share";
import { generateLangCopy, setShareAiClient, SHARE_MODEL } from "../../server/share-ai";

const news = {
  id: "n1", title: "Novo álbum", content: "Sai hoje o álbum Inner Light.",
  images: [], videoUrls: ["https://youtu.be/UnXDFIrEAUQ"], publishedAt: "2026-12-01T10:00:00Z",
};
const answer = {
  facebook: { text: "Chegou o dia! O novo álbum já saiu.", hashtags: ["Snowman", "#ProgRock"] },
  x: { text: "Inner Light já está cá fora. 🎸 ".repeat(20), hashtags: ["#Snowman", "#ProgRock", "#InnerLight", "#Extra"] },
  instagram: { text: "Novo álbum! Vídeo completo no link da bio.", hashtags: ["#InnerLight", "#Snowman"] },
  linkedin: { text: "Um marco para a banda.", hashtags: ["#Música"] },
  meta: { title: "Inner Light: o novo álbum", description: "Oito temas gravados em Almada." },
};

let parse: ReturnType<typeof vi.fn>;
beforeEach(() => {
  parse = vi.fn(async () => ({ stop_reason: "end_turn", parsed_output: answer }));
  setShareAiClient({ beta: { messages: { parse } } } as any);
});
afterEach(() => setShareAiClient(null));

it("uma resposta válida fica dentro dos limites e com as hashtags da banda", async () => {
  const r = await generateLangCopy(news, "pt");
  expect(r.fallback).toBe(false);
  expect(r.copy.meta.title).toBe("Inner Light: o novo álbum");
  for (const p of PLATFORMS) expect(checkPost(r.copy[p], p, p === "x" ? 2 : 1).ok, p).toBe(true);
  expect(r.copy.facebook.hashtags).toEqual(["#Snowman", "#ProgRock"]);
  expect(r.copy.x.hashtags).toHaveLength(3);
  expect(r.copy.instagram.hashtags.slice(0, 2)).toEqual(["#Snowman", "#ProgRock"]);
  expect(new Set(r.copy.instagram.hashtags.map((h) => h.toLowerCase())).size).toBe(r.copy.instagram.hashtags.length);
});

it("pede o modelo e as opções do design, só com o conteúdo público da notícia", async () => {
  await generateLangCopy(news, "de");
  const req = parse.mock.calls[0][0];
  expect(req).toMatchObject({ model: SHARE_MODEL, fallbacks: "default", output_config: { effort: "low" } });
  expect(req.betas).toContain("server-side-fallback-2026-07-01");
  const body = JSON.parse(req.messages[0].content);
  expect(body).toMatchObject({ targetLanguage: "German", newsTextLanguage: expect.stringContaining("Portuguese"), hasVideo: true });
  expect(Object.keys(body).sort()).toEqual(["baseHashtags", "content", "hasVideo", "newsTextLanguage", "photoCount", "publishedAt", "targetLanguage", "title"]);
});

it("JSON inválido devolve os textos de recurso", async () => {
  parse.mockResolvedValue({ stop_reason: "end_turn", parsed_output: { facebook: {} } });
  expect(await generateLangCopy(news, "pt")).toMatchObject({ fallback: true, reason: "invalid" });
  parse.mockRejectedValue(new SyntaxError("Unexpected token"));
  expect(await generateLangCopy(news, "pt")).toMatchObject({ fallback: true, reason: "invalid" });
});

it("uma recusa devolve os textos de recurso", async () => {
  parse.mockResolvedValue({ stop_reason: "refusal", parsed_output: null });
  const r = await generateLangCopy(news, "pt");
  expect(r).toMatchObject({ fallback: true, reason: "refusal" });
  expect(r.copy.instagram.text).toContain("link na bio");
});

it("tempo esgotado ou erro da API devolve os textos de recurso", async () => {
  parse.mockRejectedValue(new Anthropic.APIConnectionTimeoutError());
  expect(await generateLangCopy(news, "pt")).toMatchObject({ fallback: true, reason: "error" });
});

it("sem chave não chama a IA", async () => {
  setShareAiClient(null);
  vi.stubEnv("ANTHROPIC_API_KEY", "");
  expect(await generateLangCopy(news, "pt")).toMatchObject({ fallback: true, reason: "no_key" });
  vi.unstubAllEnvs();
});
