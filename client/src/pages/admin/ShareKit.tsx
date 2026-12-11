// Kit de partilha de uma notícia: textos por rede e idioma, imagens no formato de cada rede,
// e geração dos textos com IA (um idioma por pedido, dois de cada vez).
import { useEffect, useMemo, useRef, useState } from "react";
import { zipSync } from "fflate";
import { AlertTriangle, Check, Copy, Download, Loader2, RefreshCw, Save } from "lucide-react";
import { SiFacebook, SiLinkedin, SiX } from "react-icons/si";
import type { News } from "@shared/schema";
import {
  checkPost, composePost, firstVideoId, langCopyFor, LIMITS, newsText, PLATFORMS, SHARE_LANGS, shareImageFor,
  type LangCopy, type Platform, type ShareLang,
} from "@shared/share";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { ApiError, apiRequest, queryClient } from "@/lib/queryClient";
import { downloadBlob, fileName, renderCarousel, renderNewsImage, type ShareFormat } from "@/lib/share-image";
import { newsShareUrl, videoShareLinks } from "@/lib/share-links";

const NAMES: Record<Platform, string> = { facebook: "Facebook", x: "X", instagram: "Instagram", linkedin: "LinkedIn" };
const LANG_NAMES: Record<ShareLang, string> = { pt: "Português", en: "Inglês", fr: "Francês", es: "Espanhol", de: "Alemão" };
const REASONS: Record<string, string> = {
  no_key: "a IA não está configurada",
  refusal: "a IA recusou o pedido",
  invalid: "a resposta da IA não era válida",
  error: "a IA não respondeu a tempo",
};

type LangState = "waiting" | "running" | "done" | "fallback" | "skipped" | "failed";
type Draft = Record<Platform, { text: string; hashtags: string }> & { meta: { title: string; description: string } };

const toDraft = (copy: LangCopy): Draft => ({
  ...(Object.fromEntries(PLATFORMS.map((p) => [p, { text: copy[p].text, hashtags: copy[p].hashtags.join(" ") }])) as Record<Platform, { text: string; hashtags: string }>),
  meta: { ...copy.meta },
});
const tags = (s: string) => s.split(/[\s,]+/).filter(Boolean);

async function copyToClipboard(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

// Gera os idiomas pedidos, dois de cada vez.
async function generateAll(id: string, langs: readonly ShareLang[], force: boolean, onState: (lang: ShareLang, s: LangState, reason?: string) => void) {
  const queue = [...langs];
  const worker = async () => {
    for (let lang = queue.shift(); lang; lang = queue.shift()) {
      onState(lang, "running");
      try {
        const res = await apiRequest("POST", `/api/admin/news/${id}/share-copy/${lang}${force ? "?force=1" : ""}`);
        const body = await res.json();
        onState(lang, body.skipped ? "skipped" : body.fallback ? "fallback" : "done", body.reason);
      } catch (error) {
        onState(lang, "failed", error instanceof ApiError && error.status === 429 ? "rate_limited" : "error");
      }
    }
  };
  await Promise.all([worker(), worker()]);
}

export function ShareKit({ news, open, onOpenChange, generate }: {
  news: News | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // Gerar os textos ao abrir (depois de gravar uma notícia nova ou com texto alterado).
  generate: boolean;
}) {
  const { toast } = useToast();
  const [states, setStates] = useState<Partial<Record<ShareLang, { state: LangState; reason?: string }>>>({});
  const [running, setRunning] = useState(false);
  const [lang, setLang] = useState<ShareLang>("pt");
  const started = useRef<string | null>(null);

  const run = async (langs: readonly ShareLang[], force: boolean) => {
    if (!news) return;
    setRunning(true);
    setStates(Object.fromEntries(langs.map((l) => [l, { state: "waiting" }])));
    await generateAll(news.id, langs, force, (l, state, reason) => setStates((s) => ({ ...s, [l]: { state, reason } })));
    await queryClient.invalidateQueries({ queryKey: ["/api/news"] });
    setRunning(false);
  };

  useEffect(() => {
    if (open && generate && news && started.current !== news.id) {
      started.current = news.id;
      void run(SHARE_LANGS, false);
    }
    if (!open) {
      started.current = null;
      setStates({});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, generate, news?.id]);

  if (!news) return null;
  const finished = Object.values(states).filter((s) => s && !["waiting", "running"].includes(s.state)).length;
  const total = Object.keys(states).length;
  const fallbacks = Object.entries(states).filter(([, s]) => s?.state === "fallback" || s?.state === "failed");
  const rateLimited = fallbacks.some(([, s]) => s?.reason === "rate_limited");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto" data-testid="share-kit">
        <DialogHeader>
          <DialogTitle>Kit de partilha</DialogTitle>
          <DialogDescription>{news.title}</DialogDescription>
        </DialogHeader>

        {total > 0 && (running || finished < total) && (
          <div className="space-y-2" role="status" data-testid="share-progress">
            <p className="text-sm">A gerar os textos com IA: {finished} de {total} idiomas</p>
            <Progress value={(finished / total) * 100} aria-label="Progresso da geração" />
          </div>
        )}
        {!running && fallbacks.length > 0 && (
          <Alert variant="destructive" data-testid="share-fallback">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>{rateLimited ? "Limite de gerações atingido" : "Foram usados textos simples"}</AlertTitle>
            <AlertDescription>
              {rateLimited
                ? "Só se podem gerar 30 textos por hora. Os idiomas em falta ficam com textos simples; tenta gerar de novo mais tarde."
                : `Em ${fallbacks.map(([l, s]) => `${LANG_NAMES[l as ShareLang]} (${REASONS[s?.reason ?? "error"] ?? "erro"})`).join(", ")}. Podes editá-los ou gerar de novo.`}
            </AlertDescription>
          </Alert>
        )}

        <ShareImages news={news} />

        <Tabs value={lang} onValueChange={(v) => setLang(v as ShareLang)}>
          <TabsList className="grid w-full grid-cols-5">
            {SHARE_LANGS.map((l) => (
              <TabsTrigger key={l} value={l} data-testid={`kit-tab-${l}`}>
                {l.toUpperCase()}
                {states[l]?.state === "running" && <Loader2 className="ml-1 h-3 w-3 animate-spin" aria-label="a gerar" />}
                {(states[l]?.state === "done" || states[l]?.state === "skipped") && <Check className="ml-1 h-3 w-3" aria-label="pronto" />}
              </TabsTrigger>
            ))}
          </TabsList>
          {SHARE_LANGS.map((l) => (
            <TabsContent key={l} value={l} className="mt-4">
              <LangEditor news={news} lang={l} disabled={running}
                onRegenerate={() => run([l], true).then(() => toast({ title: "Textos gerados de novo", description: LANG_NAMES[l] }))} />
            </TabsContent>
          ))}
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

function LangEditor({ news, lang, disabled, onRegenerate }: { news: News; lang: ShareLang; disabled: boolean; onRegenerate: () => void }) {
  const { toast } = useToast();
  const saved = useMemo(() => langCopyFor(news, lang), [news, lang]);
  const [draft, setDraft] = useState<Draft>(() => toDraft(saved));
  const [saving, setSaving] = useState(false);
  useEffect(() => setDraft(toDraft(saved)), [saved]);

  const videoId = firstVideoId(news);
  const checks = Object.fromEntries(PLATFORMS.map((p) => [p, checkPost({ text: draft[p].text, hashtags: tags(draft[p].hashtags) }, p, p === "x" ? 2 : 1)])) as Record<Platform, ReturnType<typeof checkPost>>;
  const changed = PLATFORMS.filter((p) => draft[p].text !== saved[p].text || draft[p].hashtags !== saved[p].hashtags.join(" "));
  const metaChanged = draft.meta.title !== saved.meta.title || draft.meta.description !== saved.meta.description;
  const blocked = changed.some((p) => !checks[p].ok) || !draft.meta.title.trim() || !draft.meta.description.trim();

  const save = async () => {
    setSaving(true);
    try {
      const posts = Object.fromEntries(changed.map((p) => [p, { text: draft[p].text, hashtags: tags(draft[p].hashtags) }]));
      await apiRequest("PUT", `/api/admin/news/${news.id}/share-copy`, { lang, posts, ...(metaChanged ? { meta: draft.meta } : {}) });
      await queryClient.invalidateQueries({ queryKey: ["/api/news"] });
      toast({ title: "Textos gravados", description: "As tuas edições ficam protegidas quando os textos forem gerados de novo." });
    } catch {
      toast({ title: "Erro", description: "Não foi possível gravar os textos.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const copy = async (text: string) =>
    toast((await copyToClipboard(text)) ? { title: "Texto copiado" } : { title: "Não foi possível copiar", variant: "destructive" });

  const url = (source: Parameters<typeof newsShareUrl>[3]) => newsShareUrl(window.location.origin, lang, news.id, source);
  const video = videoId ? videoShareLinks(saved, videoId, url) : null;

  return (
    <div className="space-y-4">
      {saved.fallback && (
        <p className="text-sm text-muted-foreground" data-testid={`kit-simple-${lang}`}>Estes textos são simples, montados sem IA.</p>
      )}
      <div className="grid gap-3 rounded-md border p-3">
        <p className="text-sm font-medium">Pré-visualização do link (Facebook e LinkedIn)</p>
        <div className="grid gap-1">
          <Label htmlFor={`meta-title-${lang}`}>Título</Label>
          <Input id={`meta-title-${lang}`} value={draft.meta.title} maxLength={100}
            onChange={(e) => setDraft({ ...draft, meta: { ...draft.meta, title: e.target.value } })} />
        </div>
        <div className="grid gap-1">
          <Label htmlFor={`meta-desc-${lang}`}>Resumo</Label>
          <Textarea id={`meta-desc-${lang}`} rows={2} value={draft.meta.description} maxLength={300}
            onChange={(e) => setDraft({ ...draft, meta: { ...draft.meta, description: e.target.value } })} />
        </div>
      </div>

      {PLATFORMS.map((p) => {
        const check = checks[p];
        const over = !check.ok;
        return (
          <div key={p} className="grid gap-2 rounded-md border p-3" data-testid={`kit-${lang}-${p}`}>
            <div className="flex items-center justify-between gap-2">
              <p className="font-medium">{NAMES[p]}</p>
              <span className={`text-xs ${over ? "font-semibold text-destructive" : "text-muted-foreground"}`} data-testid={`kit-count-${lang}-${p}`}>
                {check.length}/{check.limit}{p === "x" ? " (com os endereços)" : ""}
                {check.tooManyTags ? ` · máximo ${LIMITS[p].hashtags} hashtags` : ""}
              </span>
            </div>
            <Textarea aria-label={`Texto para ${NAMES[p]}`} rows={p === "x" ? 3 : 6} value={draft[p].text}
              aria-invalid={over} className={over ? "border-destructive" : undefined}
              onChange={(e) => setDraft({ ...draft, [p]: { ...draft[p], text: e.target.value } })} />
            <Input aria-label={`Hashtags para ${NAMES[p]}`} value={draft[p].hashtags}
              onChange={(e) => setDraft({ ...draft, [p]: { ...draft[p], hashtags: e.target.value } })} />
            {p === "instagram" && videoId && (
              <p className="flex items-start gap-2 text-sm text-amber-500" data-testid={`kit-reel-${lang}`}>
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                Esta notícia tem vídeo. No Instagram, publica o vídeo como Reel a partir do ficheiro original (o site não descarrega vídeos do YouTube).
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => copy(composePost({ text: draft[p].text, hashtags: tags(draft[p].hashtags) }))}
                data-testid={`kit-copy-${lang}-${p}`}>
                <Copy className="mr-2 h-4 w-4" /> Copiar
              </Button>
              {saved[p].edited && <span className="self-center text-xs text-muted-foreground">Editado à mão</span>}
            </div>
          </div>
        );
      })}

      {video && (
        <div className="flex flex-wrap items-center gap-2 rounded-md border p-3" data-testid={`kit-video-${lang}`}>
          <span className="text-sm font-medium">Partilhar o vídeo:</span>
          <Button asChild variant="outline" size="sm"><a href={video.facebook} target="_blank" rel="noopener noreferrer" onClick={() => copyToClipboard(video.text("facebook"))}><SiFacebook className="mr-2 h-4 w-4" /> Facebook</a></Button>
          <Button asChild variant="outline" size="sm"><a href={video.x} target="_blank" rel="noopener noreferrer"><SiX className="mr-2 h-4 w-4" /> X</a></Button>
          <Button asChild variant="outline" size="sm"><a href={video.linkedin} target="_blank" rel="noopener noreferrer" onClick={() => copyToClipboard(video.text("linkedin"))}><SiLinkedin className="mr-2 h-4 w-4" /> LinkedIn</a></Button>
        </div>
      )}

      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" onClick={onRegenerate} disabled={disabled} data-testid={`kit-regenerate-${lang}`}>
          <RefreshCw className="mr-2 h-4 w-4" /> Gerar de novo ({lang.toUpperCase()})
        </Button>
        <Button type="button" onClick={save} disabled={saving || blocked || (!changed.length && !metaChanged)} data-testid={`kit-save-${lang}`}>
          {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />} Gravar alterações
        </Button>
      </div>
      {blocked && (changed.length > 0 || metaChanged) && (
        <p className="text-right text-sm text-destructive" role="alert">Há textos acima do limite da rede. Encurta-os para poder gravar.</p>
      )}
    </div>
  );
}

const FORMATS: { format: ShareFormat; label: string }[] = [
  { format: "link", label: "Link 1200×630" },
  { format: "feed", label: "Instagram 1080×1350" },
  { format: "story", label: "Histórias 1080×1920" },
];

function ShareImages({ news }: { news: News }) {
  const { toast } = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const image = shareImageFor(news);
  const title = newsText(news, "pt").title;

  const download = async (format: ShareFormat) => {
    setBusy(format);
    try {
      downloadBlob(await renderNewsImage(news, title, format), fileName(news, format));
    } catch {
      toast({ title: "Erro", description: "Não foi possível criar a imagem.", variant: "destructive" });
    } finally {
      setBusy(null);
    }
  };

  const carousel = async () => {
    setBusy("zip");
    try {
      const blobs = await renderCarousel(news, title);
      const files = Object.fromEntries(await Promise.all(blobs.map(async (b, i) => [fileName(news, String(i + 1).padStart(2, "0")), new Uint8Array(await b.arrayBuffer())] as const)));
      // As fotos já estão comprimidas: guardá-las sem nova compressão é mais rápido.
      const zip = zipSync(files, { level: 0 });
      downloadBlob(new Blob([zip], { type: "application/zip" }), fileName(news, "carrossel").replace(/\.jpg$/, ".zip"));
    } catch {
      toast({ title: "Erro", description: "Não foi possível criar o carrossel.", variant: "destructive" });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-md border p-3" data-testid="kit-images">
      <img src={image.url} alt="Imagem de partilha" className="h-16 w-28 rounded object-cover" data-testid="kit-share-image" />
      <div className="flex flex-wrap gap-2">
        {FORMATS.map(({ format, label }) => (
          <Button key={format} type="button" variant="outline" size="sm" disabled={!!busy} onClick={() => download(format)} data-testid={`kit-download-${format}`}>
            {busy === format ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />} {label}
          </Button>
        ))}
        <Button type="button" variant="outline" size="sm" disabled={!!busy} onClick={carousel} data-testid="kit-download-carousel">
          {busy === "zip" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />} Descarregar carrossel (.zip)
        </Button>
      </div>
    </div>
  );
}
