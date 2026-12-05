import { useState, type ImgHTMLAttributes } from "react";
import fallbackLogo from "@assets/logo-snowman-480.webp";

const WIDTHS = [400, 800, 1600];

// No site publicado, as fotos passam pelo Image CDN do Netlify no tamanho pedido.
const useCdn = () => import.meta.env.PROD && !["localhost", "127.0.0.1"].includes(window.location.hostname);

export function imageUrl(src: string, width: number): string {
  if (!src.startsWith("/objects/") || !useCdn()) return src;
  return `/.netlify/images?url=${encodeURIComponent(src)}&w=${width}&q=80`;
}

type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> & {
  src?: string | null;
  /** Largura no ecrã, para o browser escolher o ficheiro, por exemplo "(min-width: 768px) 33vw, 100vw". */
  sizes?: string;
};

// Imagem do conteúdo: tamanho certo para o ecrã, e o logótipo da banda se faltar.
export function ContentImage({ src, sizes = "100vw", alt = "", loading = "lazy", onError, ...rest }: Props) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return <img {...rest} src={fallbackLogo} alt={alt} loading={loading} data-fallback="true" style={{ objectFit: "contain", padding: "12%", ...rest.style }} />;
  }
  const cdn = src.startsWith("/objects/") && useCdn();
  return (
    <img
      {...rest}
      src={imageUrl(src, 800)}
      srcSet={cdn ? WIDTHS.map((w) => `${imageUrl(src, w)} ${w}w`).join(", ") : undefined}
      sizes={cdn ? sizes : undefined}
      alt={alt}
      loading={loading}
      decoding="async"
      onError={(e) => { setFailed(true); onError?.(e); }}
    />
  );
}
