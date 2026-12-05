import { useRef, useState, type DragEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { ApiError } from "@/lib/queryClient";
import { uploadFile, type UploadKind } from "@/lib/upload";

interface UploaderLocale {
  dialogTitle: string;
  dialogDescription: string;
  dropPasteFiles: string;
  browseFiles: string;
  uploadComplete: string;
  done: string;
  removeFile: string;
  myDevice: string;
  dropHint: string;
}

// O mesmo formato que as páginas já usavam.
export type UploadResult = { successful: { uploadURL: string; name: string }[]; failed: { name: string; error: string }[] };

interface ObjectUploaderProps {
  /** "media" escolhe imagem ou vídeo conforme o ficheiro. */
  kind: UploadKind | "media";
  maxNumberOfFiles?: number;
  maxFileSize?: number;
  accept?: string[];
  onComplete?: (result: UploadResult) => void;
  buttonClassName?: string;
  children: ReactNode;
  variant?: "default" | "outline" | "ghost" | "secondary";
  "data-testid"?: string;
  locale?: UploaderLocale;
}

const defaultLocale: UploaderLocale = {
  dialogTitle: "Carregar ficheiro",
  dialogDescription: "Arrasta ficheiros para aqui ou escolhe no computador.",
  dropPasteFiles: "Arrasta ficheiros para aqui ou %{browseFiles}",
  browseFiles: "escolhe no computador",
  uploadComplete: "Envio concluído",
  done: "Concluído",
  removeFile: "Remover ficheiro",
  myDevice: "O meu dispositivo",
  dropHint: "Larga os ficheiros aqui",
};

const ERRORS: Record<string, string> = {
  too_large: "O ficheiro é grande demais.",
  type_not_allowed: "Este tipo de ficheiro não é aceite.",
  checksum_mismatch: "O ficheiro chegou estragado. Tenta de novo.",
  uploads_unavailable: "O envio de ficheiros está indisponível.",
};

const matches = (file: File, accept?: string[]) => !accept?.length || accept.some((a) =>
  a.startsWith(".") ? file.name.toLowerCase().endsWith(a) : a.endsWith("/*") ? file.type.startsWith(a.slice(0, -1)) : file.type === a);

export function ObjectUploader({
  kind, maxNumberOfFiles = 1, maxFileSize, accept, onComplete, buttonClassName, children,
  variant = "default", "data-testid": dataTestId, locale = defaultLocale,
}: ObjectUploaderProps) {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<{ name: string; progress: number; error?: string; phase?: string; note?: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const [browseBefore, browseAfter] = locale.dropPasteFiles.split("%{browseFiles}");

  const send = async (files: File[]) => {
    if (busy || files.length === 0) return;
    const chosen = files.slice(0, maxNumberOfFiles);
    setRows(chosen.map((f) => ({ name: f.name, progress: 0 })));
    setBusy(true);
    const result: UploadResult = { successful: [], failed: [] };
    const update = (i: number, change: Partial<{ progress: number; error: string; phase: string; note: string }>) =>
      setRows((r) => r.map((row, n) => (n === i ? { ...row, ...change } : row)));
    for (const [i, file] of chosen.entries()) {
      try {
        if (!matches(file, accept)) throw new ApiError(415, "type_not_allowed");
        const k = kind === "media" ? (file.type.startsWith("video/") ? "video" : "image") : kind;
        let ready = file;
        // Vídeos: comprimidos aqui, antes de enviar, para abrirem depressa e não travarem.
        if (k === "video") {
          update(i, { phase: "A comprimir" });
          const { prepareVideo } = await import("@/lib/compress-video");
          const result = await prepareVideo(file, (p) => update(i, { progress: p * 0.6 }));
          ready = result.file;
          const mb = (n: number) => `${(n / 1048576).toFixed(1)} MB`;
          update(i, { note: result.compressed
            ? `Vídeo preparado para a web: ${mb(file.size)} → ${mb(ready.size)}.`
            : "Este browser não conseguiu comprimir o vídeo: foi enviado tal como está e pode carregar devagar. Usa o Chrome ou o Edge atualizados." });
        }
        if (maxFileSize && ready.size > maxFileSize) throw new ApiError(413, "too_large");
        const base = k === "video" ? 0.6 : 0;
        update(i, { phase: "A enviar" });
        const path = await uploadFile(ready, k, (p) => update(i, { progress: base + p * (1 - base) }));
        result.successful.push({ uploadURL: path, name: file.name });
      } catch (error) {
        const message = (error instanceof ApiError && ERRORS[error.message]) || "O envio falhou. Tenta de novo.";
        update(i, { error: message });
        result.failed.push({ name: file.name, error: message });
      }
    }
    setBusy(false);
    if (result.successful.length) onComplete?.(result);
    if (result.failed.length === 0 && !chosen.some((f) => f.type.startsWith("video/"))) setOpen(false);
  };

  const drop = (e: DragEvent) => {
    e.preventDefault();
    send(Array.from(e.dataTransfer.files));
  };

  return (
    <div>
      <Button onClick={() => { setRows([]); setOpen(true); }} className={buttonClassName} variant={variant} type="button" data-testid={dataTestId || "button-upload-file"}>
        {children}
      </Button>
      <Dialog open={open} onOpenChange={(o) => !busy && setOpen(o)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>{locale.dialogTitle}</DialogTitle>
            <DialogDescription>{locale.dialogDescription}</DialogDescription>
          </DialogHeader>
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={drop}
            className="rounded-md border-2 border-dashed border-border p-8 text-center"
            data-testid="upload-dropzone"
          >
            <p>
              {browseBefore}
              <button type="button" className="text-primary underline" onClick={() => input.current?.click()} disabled={busy}>{locale.browseFiles}</button>
              {browseAfter}
            </p>
            <input
              ref={input}
              type="file"
              className="sr-only"
              multiple={maxNumberOfFiles > 1}
              accept={accept?.join(",")}
              onChange={(e) => { send(Array.from(e.target.files ?? [])); e.target.value = ""; }}
              data-testid="input-upload-file"
            />
          </div>
          <ul className="space-y-3" aria-live="polite">
            {rows.map((row) => (
              <li key={row.name} className="space-y-1">
                <p className="text-sm">{row.name}{row.phase && !row.error ? ` · ${row.phase}` : ""}</p>
                {row.note && <p className="text-xs text-muted-foreground" data-testid="upload-note">{row.note}</p>}
                {row.error ? <p role="alert" className="text-sm text-red-400">{row.error}</p>
                  : <Progress value={row.progress * 100} aria-label={row.name} />}
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>
    </div>
  );
}
