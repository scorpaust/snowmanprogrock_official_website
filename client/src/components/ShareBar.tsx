import { useState } from "react";
import { Link2, Loader2, Share2 } from "lucide-react";
import { SiFacebook, SiInstagram, SiLinkedin, SiX, SiYoutube } from "react-icons/si";
import { composePost, firstVideoId, langCopyFor, newsText, type ShareLang, type ShareNews } from "@shared/share";
import { newsShareUrl, shareLinks, videoShareLinks, type ShareNetwork } from "@/lib/share-links";
import { downloadBlob, fileName, imageFile, renderCarousel } from "@/lib/share-image";
import { uiText } from "@/lib/ui-text";
import { cn } from "@/lib/utils";

type Notice = { message: string; text?: string };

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
  const copyText = langCopyFor(news, lang);
  const url = (source: ShareNetwork) => newsShareUrl(window.location.origin, lang, news.id, source);
  const links = shareLinks(copyText, url);
  const videoId = firstVideoId(news);
  const video = videoId ? videoShareLinks(copyText, videoId, url) : null;
  const canNativeShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  const copyThenNotify = async (text: string) => {
    setNotice((await copy(text)) ? { message: t.textCopied } : { message: t.copyFailed, text });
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
        <a href={links.facebook} {...external} className={button} aria-label={t.on("Facebook")} title={t.on("Facebook")}
          onClick={() => copyThenNotify(composePost(copyText.facebook))} data-testid="share-facebook">
          <SiFacebook className={size} aria-hidden />
        </a>
        <a href={links.x} {...external} className={button} aria-label={t.on("X")} title={t.on("X")} data-testid="share-x">
          <SiX className={size} aria-hidden />
        </a>
        <a href={links.linkedin} {...external} className={button} aria-label={t.on("LinkedIn")} title={t.on("LinkedIn")}
          onClick={() => copyThenNotify(composePost(copyText.linkedin))} data-testid="share-linkedin">
          <SiLinkedin className={size} aria-hidden />
        </a>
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
          <a href={video.facebook} {...external} className={button} aria-label={t.onVideo("Facebook")} title={t.onVideo("Facebook")}
            onClick={() => copyThenNotify(video.text("facebook"))} data-testid="share-video-facebook">
            <SiFacebook className={size} aria-hidden />
          </a>
          <a href={video.x} {...external} className={button} aria-label={t.onVideo("X")} title={t.onVideo("X")} data-testid="share-video-x">
            <SiX className={size} aria-hidden />
          </a>
          <a href={video.linkedin} {...external} className={button} aria-label={t.onVideo("LinkedIn")} title={t.onVideo("LinkedIn")}
            onClick={() => copyThenNotify(video.text("linkedin"))} data-testid="share-video-linkedin">
            <SiLinkedin className={size} aria-hidden />
          </a>
        </div>
      )}

      <div role="status" aria-live="polite" className={cn(!notice && "sr-only")} data-testid="share-notice">
        {notice && (
          <div className="rounded-md border border-border bg-card/80 p-3 text-sm">
            <p>{notice.message}</p>
            {notice.text && (
              <textarea readOnly value={notice.text} rows={4} onFocus={(e) => e.currentTarget.select()}
                className="mt-2 w-full resize-none rounded border border-border bg-background p-2 text-xs" aria-label={t.copyFailed} />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
