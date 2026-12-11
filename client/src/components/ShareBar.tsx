import { useRef, useState } from "react";
import { Check, Copy, ExternalLink, Link2, Loader2, Share2 } from "lucide-react";
import { SiFacebook, SiInstagram, SiLinkedin, SiX, SiYoutube } from "react-icons/si";
import { composePost, firstVideoId, langCopyFor, newsText, type ShareLang, type ShareNews } from "@shared/share";
import { newsShareUrl, shareLinks, videoShareLinks, type ShareNetwork } from "@/lib/share-links";
import { downloadBlob, fileName, imageFile, renderCarousel } from "@/lib/share-image";
import { uiText } from "@/lib/ui-text";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type Notice = { message: string; text?: string };
// Facebook e LinkedIn não aceitam texto: copia-se e explica-se como colar antes de abrir a rede.
type Paste = { name: "Facebook" | "LinkedIn"; href: string; text: string; copied: boolean };

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

const button = "inline-flex h-11 w-11 items-center justify-center rounded-full border border-border bg-card/60 text-foreground transition-colors hover:bg-primary hover:text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60";

// Botões de partilha de uma notícia. São ligações simples: nada das redes é carregado antes do clique.
export function ShareBar({ news, lang, compact = false, className }: { news: ShareNews; lang: ShareLang; compact?: boolean; className?: string }) {
  const t = uiText[lang].share;
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState(false);
  const [paste, setPaste] = useState<Paste | null>(null);
  // O botão que abriu a janela volta a ter o foco quando ela fecha.
  const opener = useRef<HTMLElement | null>(null);
  const copyText = langCopyFor(news, lang);
  const url = (source: ShareNetwork) => newsShareUrl(window.location.origin, lang, news.id, source);
  const links = shareLinks(copyText, url);
  const videoId = firstVideoId(news);
  const video = videoId ? videoShareLinks(copyText, videoId, url) : null;
  const canNativeShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  // A cópia acontece no próprio clique, que é quando o browser a deixa fazer.
  const openPaste = async (name: Paste["name"], href: string, text: string) => {
    setNotice(null);
    opener.current = document.activeElement as HTMLElement | null;
    setPaste({ name, href, text, copied: await copy(text) });
  };

  const instagram = async () => {
    setBusy(true);
    setNotice({ message: t.preparing });
    const caption = composePost(copyText.instagram);
    const copied = await copy(caption);
    try {
      const blobs = await renderCarousel(news, newsText(news, lang).title);
      const files = blobs.map((b, i) => imageFile(b, fileName(news, String(i + 1))));
      if (canNativeShare && navigator.canShare?.({ files })) {
        await navigator.share({ files, text: caption });
        setNotice(copied ? { message: t.instagramMobile } : { message: t.copyFailed, text: caption });
      } else if (canNativeShare && files.length > 1 && navigator.canShare?.({ files: files.slice(0, 1) })) {
        await navigator.share({ files: files.slice(0, 1), text: caption });
        setNotice({ message: `${t.instagramOne} ${copied ? t.instagramMobile : ""}`.trim(), text: copied ? undefined : caption });
      } else {
        downloadBlob(blobs[0], fileName(news, "instagram"));
        setNotice(copied ? { message: t.instagramDesktop } : { message: t.copyFailed, text: caption });
      }
    } catch (error) {
      // Cancelar o menu do telemóvel não é um erro.
      if ((error as DOMException)?.name !== "AbortError") setNotice({ message: t.failed, text: caption });
      else setNotice(null);
    } finally {
      setBusy(false);
    }
  };

  const native = async () => {
    try {
      await navigator.share({ title: copyText.meta.title, text: copyText.meta.description, url: url("native") });
    } catch {
      // O visitante fechou o menu.
    }
  };

  const external = { target: "_blank", rel: "noopener noreferrer" } as const;
  const size = compact ? "h-4 w-4" : "h-5 w-5";

  return (
    <div className={cn("space-y-3", className)}>
      <div role="group" aria-label={t.title} className="flex flex-wrap items-center gap-2">
        {!compact && <span className="mr-1 text-sm font-medium text-muted-foreground">{t.title}</span>}
        <button type="button" className={button} aria-label={t.on("Facebook")} title={t.on("Facebook")} aria-haspopup="dialog"
          onClick={() => openPaste("Facebook", links.facebook, composePost(copyText.facebook))} data-testid="share-facebook">
          <SiFacebook className={size} aria-hidden />
        </button>
        <a href={links.x} {...external} className={button} aria-label={t.on("X")} title={t.on("X")} data-testid="share-x">
          <SiX className={size} aria-hidden />
        </a>
        <button type="button" className={button} aria-label={t.on("LinkedIn")} title={t.on("LinkedIn")} aria-haspopup="dialog"
          onClick={() => openPaste("LinkedIn", links.linkedin, composePost(copyText.linkedin))} data-testid="share-linkedin">
          <SiLinkedin className={size} aria-hidden />
        </button>
        <button type="button" className={button} onClick={instagram} disabled={busy} aria-label={t.on("Instagram")} title={t.on("Instagram")} data-testid="share-instagram">
          {busy ? <Loader2 className={cn(size, "animate-spin")} aria-hidden /> : <SiInstagram className={size} aria-hidden />}
        </button>
        <button type="button" className={button} aria-label={t.copyLink} title={t.copyLink} data-testid="share-copy"
          onClick={async () => setNotice((await copy(url("copy"))) ? { message: t.linkCopied } : { message: t.copyFailed, text: url("copy") })}>
          <Link2 className={size} aria-hidden />
        </button>
        {canNativeShare && (
          <button type="button" className={button} onClick={native} aria-label={t.native} title={t.native} data-testid="share-native">
            <Share2 className={size} aria-hidden />
          </button>
        )}
      </div>

      {video && !compact && (
        <div role="group" aria-label={t.video} className="flex flex-wrap items-center gap-2" data-testid="share-video">
          <span className="mr-1 inline-flex items-center gap-1 text-sm font-medium text-muted-foreground">
            <SiYoutube className="h-4 w-4" aria-hidden /> {t.video}
          </span>
          <button type="button" className={button} aria-label={t.onVideo("Facebook")} title={t.onVideo("Facebook")} aria-haspopup="dialog"
            onClick={() => openPaste("Facebook", video.facebook, video.text("facebook"))} data-testid="share-video-facebook">
            <SiFacebook className={size} aria-hidden />
          </button>
          <a href={video.x} {...external} className={button} aria-label={t.onVideo("X")} title={t.onVideo("X")} data-testid="share-video-x">
            <SiX className={size} aria-hidden />
          </a>
          <button type="button" className={button} aria-label={t.onVideo("LinkedIn")} title={t.onVideo("LinkedIn")} aria-haspopup="dialog"
            onClick={() => openPaste("LinkedIn", video.linkedin, video.text("linkedin"))} data-testid="share-video-linkedin">
            <SiLinkedin className={size} aria-hidden />
          </button>
        </div>
      )}

      <Dialog open={!!paste} onOpenChange={(o) => !o && setPaste(null)}>
        <DialogContent className="max-w-lg" closeLabel={t.close} data-testid="share-paste"
          onCloseAutoFocus={(e) => { e.preventDefault(); opener.current?.focus(); }}>
          {paste && (
            <>
              <DialogHeader>
                <DialogTitle>{t.pasteTitle(paste.name)}</DialogTitle>
                <DialogDescription>
                  <span className={cn("flex items-center gap-2 font-medium", paste.copied ? "text-foreground" : "text-amber-500")} data-testid="share-paste-status">
                    {paste.copied ? <Check className="h-4 w-4" aria-hidden /> : null}
                    {paste.copied ? t.textCopied : t.copyFailed}
                  </span>
                  <span className="mt-2 block">{t.pasteSteps.replace("{n}", paste.name)}</span>
                </DialogDescription>
              </DialogHeader>
              <textarea readOnly value={paste.text} rows={7} id={`share-paste-${news.id}`} name="share-text" onFocus={(e) => e.currentTarget.select()} aria-label={t.pasteTitle(paste.name)}
                className="w-full resize-none rounded border border-border bg-background p-2 text-sm" data-testid="share-paste-text" />
              <DialogFooter className="gap-2 sm:gap-2">
                <Button type="button" variant="outline" data-testid="share-paste-copy"
                  onClick={async () => setPaste({ ...paste, copied: await copy(paste.text) })}>
                  <Copy className="mr-2 h-4 w-4" aria-hidden /> {t.copyAgain}
                </Button>
                <Button asChild data-testid="share-paste-open">
                  <a href={paste.href} {...external} onClick={() => setPaste(null)}>
                    <ExternalLink className="mr-2 h-4 w-4" aria-hidden /> {t.open(paste.name)}
                  </a>
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <div role="status" aria-live="polite" className={cn(!notice && "sr-only")} data-testid="share-notice">
        {notice && (
          <div className="rounded-md border border-border bg-card/80 p-3 text-sm">
            <p>{notice.message}</p>
            {notice.text && (
              <textarea readOnly value={notice.text} rows={4} id={`share-notice-${news.id}`} name="share-text" onFocus={(e) => e.currentTarget.select()}
                className="mt-2 w-full resize-none rounded border border-border bg-background p-2 text-xs" aria-label={t.copyFailed} />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
