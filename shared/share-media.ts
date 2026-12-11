// Fotos e vídeos da partilha, sem dependências: usado também pela Edge Function (Deno).
type MediaNews = { images?: string[] | null; videoUrls?: string[] | null; shareImage?: string | null };

// --- YouTube ---------------------------------------------------------------

const YOUTUBE = /(?:youtube\.com\/watch\?v=|youtube\.com\/embed\/|youtube\.com\/shorts\/|youtu\.be\/)([a-zA-Z0-9_-]{11})/;
export const youtubeId = (url: string): string | null => YOUTUBE.exec(url)?.[1] ?? null;
export const youtubeUrl = (id: string) => `https://youtu.be/${id}`;
export const youtubeThumb = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
export const firstVideoId = (news: Pick<MediaNews, "videoUrls">): string | null =>
  (news.videoUrls ?? []).map(youtubeId).find((id): id is string => Boolean(id)) ?? null;

// --- Imagem de partilha ----------------------------------------------------

export const DEFAULT_SHARE_IMAGE = "/social-preview.jpg";
export type ShareImage = { url: string; kind: "photo" | "video" | "default"; videoId?: string };

// Ordem: foto escolhida (se ainda existir), primeira foto, miniatura do vídeo, foto da banda.
export function shareImageFor(news: MediaNews): ShareImage {
  const images = news.images ?? [];
  if (news.shareImage && images.includes(news.shareImage)) return { url: news.shareImage, kind: "photo" };
  if (images[0]) return { url: images[0], kind: "photo" };
  const id = firstVideoId(news);
  if (id) return { url: youtubeThumb(id), kind: "video", videoId: id };
  return { url: DEFAULT_SHARE_IMAGE, kind: "default" };
}

// Fotos para o carrossel do Instagram: a imagem de partilha primeiro, até 10.
export function carouselImages(news: MediaNews, max = 10): string[] {
  const first = shareImageFor(news);
  const rest = (news.images ?? []).filter((u) => u !== first.url);
  return [first.url, ...rest].slice(0, max);
}
