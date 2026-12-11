// Ligações de partilha. São endereços simples das redes: nenhum programa delas é carregado no site.
import { composePost, youtubeUrl, type LangCopy, type ShareLang } from "@shared/share";
import { routes } from "./routes";

export type ShareNetwork = "facebook" | "x" | "linkedin" | "instagram" | "copy" | "native";

// Endereço da notícia a partilhar: indica o idioma (para a pré-visualização) e de onde veio a visita.
export function newsShareUrl(origin: string, lang: ShareLang, id: string, source: ShareNetwork): string {
  const url = new URL(routes.newsDetail(lang, id), origin);
  url.searchParams.set("lang", lang);
  url.searchParams.set("utm_source", source);
  url.searchParams.set("utm_medium", "social");
  return url.toString();
}

const withParams = (base: string, params: Record<string, string>) => `${base}?${new URLSearchParams(params).toString()}`;

export const xIntent = (text: string, url: string) => withParams("https://x.com/intent/tweet", { text, url });
export const facebookShare = (url: string) => withParams("https://www.facebook.com/sharer/sharer.php", { u: url });
export const linkedinShare = (url: string) => withParams("https://www.linkedin.com/sharing/share-offsite/", { url });

// Ligações para partilhar a notícia em cada rede, com o texto preparado.
export function shareLinks(copy: LangCopy, newsUrl: (source: ShareNetwork) => string) {
  return {
    x: xIntent(composePost(copy.x), newsUrl("x")),
    facebook: facebookShare(newsUrl("facebook")),
    linkedin: linkedinShare(newsUrl("linkedin")),
  };
}

// Partilhar o vídeo: o endereço é o do YouTube (as redes mostram-no a tocar) e o da notícia vai no texto.
export function videoShareLinks(copy: LangCopy, videoId: string, newsUrl: (source: ShareNetwork) => string) {
  const video = youtubeUrl(videoId);
  return {
    x: xIntent(`${composePost(copy.x)}\n${newsUrl("x")}`, video),
    facebook: facebookShare(video),
    linkedin: linkedinShare(video),
    // Texto a copiar para o Facebook e o LinkedIn, com o endereço da notícia.
    text: (network: "facebook" | "linkedin") => `${composePost(copy[network])}\n\n${newsUrl(network)}`,
  };
}
