// Imagens de partilha desenhadas no browser: foto, gradiente, título e logótipo, no formato de cada rede.
// As fotos vêm sempre da mesma origem (ou pela Image CDN do Netlify), para o canvas poder ser exportado.
import logoUrl from "@assets/logo-snowman-480.webp";
import { carouselImages, DEFAULT_SHARE_IMAGE, shareImageFor, type ShareNews } from "@shared/share";

export const SHARE_FORMATS = {
  link: { width: 1200, height: 630 },
  feed: { width: 1080, height: 1350 },
  story: { width: 1080, height: 1920 },
} as const;
export type ShareFormat = keyof typeof SHARE_FORMATS;

const onSite = () => !["localhost", "127.0.0.1"].includes(window.location.hostname);

// Endereço da foto para o canvas: pela Image CDN no site publicado, já no tamanho certo.
export function canvasSource(url: string, width: number, height: number): string {
  const ours = url.startsWith("/objects/") || url.startsWith("https://i.ytimg.com/");
  if (!ours || !import.meta.env.PROD || !onSite()) return url;
  return `/.netlify/images?url=${encodeURIComponent(url)}&w=${width}&h=${height}&fit=cover&fm=jpg&q=85`;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`imagem: ${src}`));
    img.src = src;
  });
}

async function loadWithFallback(src: string): Promise<HTMLImageElement> {
  try {
    return await loadImage(src);
  } catch {
    // Vídeo apagado, foto em falta ou outra origem: fica a foto da banda.
    return loadImage(DEFAULT_SHARE_IMAGE);
  }
}

function cover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, w: number, h: number) {
  const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const dw = img.naturalWidth * scale;
  const dh = img.naturalHeight * scale;
  ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width <= maxWidth || !line) line = next;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    let last = kept[maxLines - 1];
    while (last && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1);
    kept[maxLines - 1] = `${last.trimEnd()}…`;
    return kept;
  }
  return lines;
}

function playIcon(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(x - r * 0.3, y - r * 0.45);
  ctx.lineTo(x + r * 0.5, y);
  ctx.lineTo(x - r * 0.3, y + r * 0.45);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export type RenderOptions = { title?: string | null; video?: boolean };

// Desenha uma imagem de partilha e devolve-a em JPEG.
export async function renderShareImage(src: string, format: ShareFormat, options: RenderOptions = {}): Promise<Blob> {
  const { width, height } = SHARE_FORMATS[format];
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  const [photo, logo] = await Promise.all([
    loadWithFallback(canvasSource(src, width, height)),
    loadImage(logoUrl).catch(() => null),
    document.fonts?.load(`800 64px Poppins`).catch(() => undefined),
  ]);

  ctx.fillStyle = "#0b0712";
  ctx.fillRect(0, 0, width, height);
  cover(ctx, photo, width, height);

  // Gradiente escuro em baixo, para o título se ler sobre qualquer foto.
  const gradient = ctx.createLinearGradient(0, height * 0.35, 0, height);
  gradient.addColorStop(0, "rgba(11,7,18,0)");
  gradient.addColorStop(1, "rgba(11,7,18,0.92)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  const pad = Math.round(width * 0.06);
  if (options.video) playIcon(ctx, width / 2, height * (options.title ? 0.4 : 0.5), Math.round(Math.min(width, height) * 0.12));

  if (logo) {
    const size = Math.round(Math.min(width, height) * 0.16);
    ctx.globalAlpha = 0.95;
    ctx.drawImage(logo, pad, pad, size, size);
    ctx.globalAlpha = 1;
  }

  if (options.title) {
    const fontSize = Math.round(width * (format === "link" ? 0.048 : 0.064));
    ctx.font = `800 ${fontSize}px Poppins, Montserrat, sans-serif`;
    ctx.fillStyle = "#ffffff";
    ctx.textBaseline = "alphabetic";
    ctx.shadowColor = "rgba(0,0,0,0.6)";
    ctx.shadowBlur = 12;
    const lines = wrap(ctx, options.title, width - pad * 2, format === "link" ? 2 : 4);
    const lineHeight = Math.round(fontSize * 1.18);
    let y = height - pad - lineHeight * (lines.length - 1);
    // Faixa roxa por cima do título, a cor do site.
    ctx.fillStyle = "#a855f7";
    ctx.fillRect(pad, y - fontSize - Math.round(fontSize * 0.6), Math.round(width * 0.12), Math.max(6, Math.round(fontSize * 0.12)));
    ctx.fillStyle = "#ffffff";
    for (const line of lines) {
      ctx.fillText(line, pad, y);
      y += lineHeight;
    }
    ctx.shadowBlur = 0;
  }

  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("canvas vazio"))), "image/jpeg", 0.9),
  );
}

export const imageFile = (blob: Blob, name: string) => new File([blob], name, { type: "image/jpeg" });

// Imagem de partilha da notícia (foto escolhida, primeira foto, miniatura do vídeo ou foto da banda).
export function renderNewsImage(news: ShareNews, title: string, format: ShareFormat): Promise<Blob> {
  const image = shareImageFor(news);
  return renderShareImage(image.url, format, { title, video: image.kind === "video" });
}

// Carrossel do Instagram: até 10 imagens 1080×1350, título só na primeira.
export async function renderCarousel(news: ShareNews, title: string): Promise<Blob[]> {
  const first = shareImageFor(news);
  const urls = carouselImages(news);
  const out: Blob[] = [];
  for (const [i, url] of urls.entries()) {
    out.push(await renderShareImage(url, "feed", i === 0 ? { title, video: first.kind === "video" } : {}));
  }
  return out;
}

export function fileName(news: Pick<ShareNews, "id" | "publishedAt">, suffix: string) {
  const date = news.publishedAt ? new Date(news.publishedAt).toISOString().slice(0, 10) : "noticia";
  return `snowman-${date}-${suffix}.jpg`;
}

export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
