import { describe, expect, it } from "vitest";
import {
  carouselImages, checkPost, composePost, fallbackLangCopy, fitLangCopy, fitPost, LIMITS, langCopySchema, mergeLangCopy,
  normalizeHashtags, PLATFORMS, postLength, shareCopySchema, shareImageFor, SHARE_LANGS, sourceKey, textLength, youtubeId,
  type ShareNews,
} from "@shared/share";

const PHOTO = (n: number) => `/objects/uploads/00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const news = (over: Partial<ShareNews> = {}): ShareNews => ({
  id: "n1",
  title: "Novo álbum: Inner Light",
  content: "A banda lança hoje o novo álbum. São oito temas gravados em Almada! Há concerto de apresentação em março.",
  images: [],
  videoUrls: [],
  ...over,
});

describe("limites das redes", () => {
  it("o X conta o endereço como 23 e os emojis como 2", () => {
    expect(textLength("ab", "x")).toBe(2);
    expect(textLength("🎸", "x")).toBe(2);
    expect(textLength("🎸", "facebook")).toBe(1);
    expect(postLength({ text: "olá", hashtags: [] }, "x")).toBe(3 + 24);
    expect(postLength({ text: "olá", hashtags: [] }, "x", 2)).toBe(3 + 48);
  });

  it("corta cada rede ao seu limite, contando as hashtags", () => {
    const long = "palavra ".repeat(600);
    for (const p of PLATFORMS) {
      const fitted = fitPost({ text: long, hashtags: ["#Snowman", "#ProgRock"], edited: false }, p);
      const check = checkPost(fitted, p);
      expect(check.ok, p).toBe(true);
      expect(check.length, p).toBeLessThanOrEqual(LIMITS[p].chars);
      expect(fitted.text.endsWith("…"), p).toBe(true);
    }
  });

  it("no X com emojis o total continua dentro dos 280", () => {
    const fitted = fitPost({ text: "🎸🥁".repeat(200), hashtags: ["#Snowman"], edited: false }, "x", 2);
    expect(postLength(fitted, "x", 2)).toBeLessThanOrEqual(280);
    expect(Array.from(fitted.text).every((c) => c !== "�")).toBe(true);
  });

  it("limpa, junta e limita as hashtags", () => {
    expect(normalizeHashtags(["Snowman", "#snowman", "##Prog Rock!", "#2025", "#Música"], 15)).toEqual(["#Snowman", "#ProgRock", "#Música"]);
    const many = Array.from({ length: 40 }, (_, i) => `#tag${i}`);
    expect(fitPost({ text: "x", hashtags: many, edited: false }, "instagram").hashtags).toHaveLength(15);
    expect(checkPost({ text: "x", hashtags: many.slice(0, 16) }, "instagram").tooManyTags).toBe(true);
  });

  it("junta texto e hashtags numa publicação", () => {
    expect(composePost({ text: " Olá ", hashtags: ["#a", "#b"] })).toBe("Olá\n\n#a #b");
    expect(composePost({ text: "Olá", hashtags: [] })).toBe("Olá");
  });
});

describe("texto de recurso", () => {
  it("cria as 4 redes nos 5 idiomas, dentro dos limites e válidas", () => {
    for (const lang of SHARE_LANGS) {
      const copy = fallbackLangCopy(news(), lang);
      expect(langCopySchema.parse(copy)).toBeTruthy();
      for (const p of PLATFORMS) expect(checkPost(copy[p], p, p === "x" ? 2 : 1).ok, `${lang} ${p}`).toBe(true);
      expect(copy.fallback).toBe(true);
    }
  });

  it("sem tradução usa o português, com a chamada no idioma pedido", () => {
    const copy = fallbackLangCopy(news(), "de");
    expect(copy.meta.title).toBe("Novo álbum: Inner Light");
    expect(copy.facebook.text).toContain("Website der Band");
    expect(copy.instagram.hashtags).toContain("#MusikAusPortugal");
  });

  it("com tradução usa o texto traduzido", () => {
    const copy = fallbackLangCopy(news({ titleEn: "New album", contentEn: "Out today." }), "en");
    expect(copy.meta.title).toBe("New album");
    expect(copy.x.text).toContain("Out today.");
  });

  it("com vídeo, o Instagram remete para o link da bio", () => {
    const copy = fallbackLangCopy(news({ videoUrls: ["https://youtu.be/UnXDFIrEAUQ?si=x"] }), "pt");
    expect(copy.instagram.text).toContain("vídeo completo pelo link na bio");
    expect(fallbackLangCopy(news(), "pt").instagram.text).toContain("Link na bio");
  });

  it("a impressão digital muda com o texto e não com as imagens", () => {
    const a = sourceKey(news(), "pt");
    expect(sourceKey(news({ images: [PHOTO(1)] }), "pt")).toBe(a);
    expect(sourceKey(news({ title: "Outro" }), "pt")).not.toBe(a);
    expect(sourceKey(news(), "en")).not.toBe(a);
  });

  it("mantém as edições manuais ao juntar textos novos", () => {
    const saved = fallbackLangCopy(news(), "pt");
    saved.x = { text: "Editado à mão", hashtags: ["#Snowman"], edited: true };
    const fresh = fitLangCopy({ ...fallbackLangCopy(news({ title: "Outro" }), "pt"), fallback: false });
    const merged = mergeLangCopy(saved, fresh);
    expect(merged.x.text).toBe("Editado à mão");
    expect(merged.facebook.text).toContain("Outro");
  });

  it("o esquema recusa idiomas desconhecidos", () => {
    expect(shareCopySchema.safeParse({ it: fallbackLangCopy(news(), "pt") }).success).toBe(false);
    expect(shareCopySchema.safeParse({ pt: fallbackLangCopy(news(), "pt") }).success).toBe(true);
  });
});

describe("imagem de partilha", () => {
  it("usa a foto escolhida", () => {
    expect(shareImageFor({ images: [PHOTO(1), PHOTO(2), PHOTO(3)], shareImage: PHOTO(3) })).toEqual({ url: PHOTO(3), kind: "photo" });
  });
  it("volta à primeira foto quando a escolhida foi apagada", () => {
    expect(shareImageFor({ images: [PHOTO(1), PHOTO(2)], shareImage: PHOTO(3) }).url).toBe(PHOTO(1));
  });
  it("sem fotos usa a miniatura do primeiro vídeo do YouTube", () => {
    expect(shareImageFor({ images: [], videoUrls: ["https://exemplo.com/x", "https://www.youtube.com/watch?v=UnXDFIrEAUQ"] }))
      .toEqual({ url: "https://i.ytimg.com/vi/UnXDFIrEAUQ/hqdefault.jpg", kind: "video", videoId: "UnXDFIrEAUQ" });
  });
  it("sem fotos nem vídeos válidos usa a foto da banda", () => {
    expect(shareImageFor({ images: [], videoUrls: ["https://youtube.com/watch?v=curto"] })).toEqual({ url: "/social-preview.jpg", kind: "default" });
    expect(youtubeId("https://youtu.be/UnXDFIrEAUQ?si=1")).toBe("UnXDFIrEAUQ");
  });
  it("o carrossel começa pela imagem de partilha e tem no máximo 10", () => {
    const images = Array.from({ length: 12 }, (_, i) => PHOTO(i + 1));
    const list = carouselImages({ images, shareImage: PHOTO(5) });
    expect(list).toHaveLength(10);
    expect(list[0]).toBe(PHOTO(5));
    expect(new Set(list).size).toBe(10);
  });
});
