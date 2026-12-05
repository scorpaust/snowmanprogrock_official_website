import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Play, X } from "lucide-react";
import type { Gallery } from "@shared/schema";
import { ContentImage, imageUrl } from "@/components/ContentImage";
import { QueryState } from "@/components/PageState";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useSEO } from "@/hooks/use-seo";
import { normalizeLanguage, routes, type Language } from "@/lib/routes";

const text: Record<Language, { title: string; description: string; photos: string; videos: string; noPhotos: string; noVideos: string; previous: string; next: string; close: string; of: string; open: string }> = {
  pt: { title: "Galeria", description: "Fotos e vídeos dos Snowman: concertos, estúdio e bastidores.", photos: "Fotos", videos: "Vídeos", noPhotos: "Ainda não há fotos.", noVideos: "Ainda não há vídeos.", previous: "Anterior", next: "Seguinte", close: "Fechar", of: "de", open: "Abrir" },
  en: { title: "Gallery", description: "Photos and videos of Snowman: concerts, studio and behind the scenes.", photos: "Photos", videos: "Videos", noPhotos: "No photos yet.", noVideos: "No videos yet.", previous: "Previous", next: "Next", close: "Close", of: "of", open: "Open" },
  fr: { title: "Galerie", description: "Photos et vidéos de Snowman : concerts, studio et coulisses.", photos: "Photos", videos: "Vidéos", noPhotos: "Pas encore de photos.", noVideos: "Pas encore de vidéos.", previous: "Précédente", next: "Suivante", close: "Fermer", of: "sur", open: "Ouvrir" },
  es: { title: "Galería", description: "Fotos y vídeos de Snowman: conciertos, estudio y entre bastidores.", photos: "Fotos", videos: "Vídeos", noPhotos: "Todavía no hay fotos.", noVideos: "Todavía no hay vídeos.", previous: "Anterior", next: "Siguiente", close: "Cerrar", of: "de", open: "Abrir" },
  de: { title: "Galerie", description: "Fotos und Videos von Snowman: Konzerte, Studio und hinter den Kulissen.", photos: "Fotos", videos: "Videos", noPhotos: "Noch keine Fotos.", noVideos: "Noch keine Videos.", previous: "Zurück", next: "Weiter", close: "Schließen", of: "von", open: "Öffnen" },
};

const caption = (item: Gallery, lang: Language) =>
  (lang === "pt" ? null : { en: item.captionEn, fr: item.captionFr, es: item.captionEs, de: item.captionDe }[lang]) || item.caption || "";

export default function GalleryPage({ language }: { language: string }) {
  const lang = normalizeLanguage(language);
  const t = text[lang];
  useSEO({ title: t.title, description: t.description, url: routes.gallery(lang), lang });
  const query = useQuery<Gallery[]>({ queryKey: ["/api/gallery"] });
  const [tab, setTab] = useState<"photo" | "video">("photo");
  const [open, setOpen] = useState<number | null>(null);
  const touchStart = useRef<number | null>(null);
  // A foto que abriu a janela recebe o foco quando ela fecha.
  const opener = useRef<HTMLButtonElement | null>(null);

  const items = (query.data ?? []).filter((i) => i.type === tab);
  const current = open === null ? null : items[open];
  const go = (step: number) => setOpen((i) => (i === null ? i : (i + step + items.length) % items.length));

  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, items.length]);

  return (
    <div className="min-h-screen pb-16 pt-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <h1 className="page-title mb-10" data-testid="text-gallery-title">{t.title}</h1>

        <div className="mb-10 flex gap-3" role="group" aria-label={t.title}>
          {(["photo", "video"] as const).map((kind) => (
            <Button key={kind} variant={tab === kind ? "default" : "outline"} aria-pressed={tab === kind}
              onClick={() => { setTab(kind); setOpen(null); }} data-testid={`button-tab-${kind}s`}>
              {kind === "photo" ? t.photos : t.videos}
            </Button>
          ))}
        </div>

        <QueryState query={query} language={lang} isEmpty={items.length === 0} empty={tab === "photo" ? t.noPhotos : t.noVideos}>
          {/* Grelha com proporção fixa: o espaço de cada foto está reservado e a página não salta. */}
          <ul className={tab === "photo" ? "grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4" : "grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3"}>
            {items.map((item, i) => (
              <li key={item.id} className="break-inside-avoid">
                <button type="button" onClick={(e) => { opener.current = e.currentTarget; setOpen(i); }} aria-label={`${t.open}: ${caption(item, lang) || `${i + 1} ${t.of} ${items.length}`}`}
                  className={`group relative block w-full overflow-hidden rounded-md bg-card ${item.type === "video" ? "aspect-video" : "aspect-[4/5]"}`}
                  data-testid={`${item.type === "photo" ? "img-photo" : "video"}-${item.id}`}>
                  {item.type === "photo" || item.thumbnail ? (
                    <ContentImage src={item.type === "photo" ? item.url : item.thumbnail} alt="" sizes="(min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
                  ) : (
                    <video src={`${item.url}#t=1`} preload="metadata" muted playsInline className="h-full w-full object-cover" aria-hidden data-testid={`video-frame-${item.id}`} />
                  )}
                  {item.type === "video" && (
                    <span className="absolute inset-0 flex items-center justify-center bg-black/40 transition-colors group-hover:bg-black/60" aria-hidden>
                      <span className="rounded-full bg-primary p-4"><Play className="h-8 w-8 fill-white text-white" /></span>
                    </span>
                  )}
                </button>
                {/* Legenda por baixo, curta: a foto nunca fica tapada. O texto inteiro aparece ao abrir. */}
                {caption(item, lang) && (
                  <p className="mt-1.5 line-clamp-2 text-xs leading-snug text-gray-300 sm:text-sm" data-testid={`caption-${item.id}`}>{caption(item, lang)}</p>
                )}
              </li>
            ))}
          </ul>
        </QueryState>
      </div>

      <Dialog open={current !== null} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className="max-w-6xl border-white/10 bg-black p-0 [&>button]:hidden" data-testid="dialog-lightbox"
          onCloseAutoFocus={(e) => { e.preventDefault(); opener.current?.focus(); }}
          onTouchStart={(e) => { touchStart.current = e.touches[0].clientX; }}
          onTouchEnd={(e) => {
            if (touchStart.current === null) return;
            const dx = e.changedTouches[0].clientX - touchStart.current;
            if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
            touchStart.current = null;
          }}>
          {current && (
            <figure className="relative">
              <DialogTitle className="sr-only">{caption(current, lang) || t.title}</DialogTitle>
              {current.type === "photo" ? (
                <ContentImage key={current.id} src={current.url} alt={caption(current, lang)} sizes="100vw" loading="eager" className="max-h-[85vh] w-full object-contain" data-testid="lightbox-image" />
              ) : (
                <video key={current.id} src={current.url} poster={current.thumbnail ? imageUrl(current.thumbnail, 1600) : undefined} controls autoPlay playsInline className="max-h-[85vh] w-full" />
              )}
              <figcaption className="flex items-center justify-between gap-4 p-4 text-sm text-gray-200">
                <span>{caption(current, lang)}</span>
                <span aria-live="polite" data-testid="lightbox-counter">{(open ?? 0) + 1} {t.of} {items.length}</span>
              </figcaption>
              <Button variant="ghost" size="icon" onClick={() => setOpen(null)} aria-label={t.close} className="absolute right-2 top-2 bg-black/60 text-white" data-testid="button-close-lightbox">
                <X className="h-6 w-6" aria-hidden />
              </Button>
              {items.length > 1 && (
                <>
                  <Button variant="ghost" size="icon" onClick={() => go(-1)} aria-label={t.previous} className="absolute left-2 top-1/2 h-12 w-12 -translate-y-1/2 bg-black/60 text-white" data-testid="button-previous">
                    <ChevronLeft className="h-7 w-7" aria-hidden />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => go(1)} aria-label={t.next} className="absolute right-2 top-1/2 h-12 w-12 -translate-y-1/2 bg-black/60 text-white" data-testid="button-next">
                    <ChevronRight className="h-7 w-7" aria-hidden />
                  </Button>
                </>
              )}
            </figure>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
