import { expect, it } from "vitest";
import { fallbackLangCopy, postLength } from "@shared/share";
import { facebookShare, linkedinShare, newsShareUrl, shareLinks, videoShareLinks, xIntent } from "../../client/src/lib/share-links";

const SITE = "https://www.snowmanprogrock.com";
const news = { id: "abc-1", title: "Concerto em Almada 🎸", content: "Ação, emoção & rock: já no sábado!" };

it("o endereço da notícia leva o idioma e a origem da visita", () => {
  expect(newsShareUrl(SITE, "es", "abc-1", "x")).toBe(`${SITE}/noticias/abc-1?lang=es&utm_source=x&utm_medium=social`);
  expect(newsShareUrl(SITE, "de", "abc-1", "facebook")).toBe(`${SITE}/nachrichten/abc-1?lang=de&utm_source=facebook&utm_medium=social`);
});

it("cada rede tem o seu formato de ligação", () => {
  const url = `${SITE}/news/abc-1?lang=en`;
  expect(xIntent("Olá", url)).toBe(`https://x.com/intent/tweet?text=Ol%C3%A1&url=${encodeURIComponent(url)}`);
  expect(facebookShare(url)).toBe(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`);
  expect(linkedinShare(url)).toBe(`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`);
});

it("acentos, emojis e & vão codificados e voltam iguais", () => {
  const copy = fallbackLangCopy(news, "pt");
  const links = shareLinks(copy, (s) => newsShareUrl(SITE, "pt", news.id, s));
  const x = new URL(links.x);
  expect(x.searchParams.get("text")).toContain("Concerto em Almada 🎸");
  expect(x.searchParams.get("text")).toContain("Ação, emoção & rock");
  expect(x.searchParams.get("url")).toBe(`${SITE}/noticias/abc-1?lang=pt&utm_source=x&utm_medium=social`);
  expect(new URL(links.facebook).searchParams.get("u")).toContain("utm_source=facebook");
});

it("partilhar o vídeo usa o endereço do YouTube e põe o da notícia no texto", () => {
  const copy = fallbackLangCopy(news, "en");
  const links = videoShareLinks(copy, "UnXDFIrEAUQ", (s) => newsShareUrl(SITE, "en", news.id, s));
  const x = new URL(links.x);
  expect(x.searchParams.get("url")).toBe("https://youtu.be/UnXDFIrEAUQ");
  expect(x.searchParams.get("text")).toContain(`${SITE}/news/abc-1?lang=en&utm_source=x`);
  // O texto já conta com dois endereços (vídeo e notícia), dentro dos 280.
  expect(postLength(copy.x, "x", 2)).toBeLessThanOrEqual(280);
  expect(new URL(links.facebook).searchParams.get("u")).toBe("https://youtu.be/UnXDFIrEAUQ");
  expect(links.text("linkedin")).toContain("utm_source=linkedin");
});
