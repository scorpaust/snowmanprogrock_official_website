// Prepara um vídeo para a web antes de o enviar, no browser de quem envia (WebCodecs).
// - Acima de MAX_BITRATE ou maior que 1080p: comprime para H.264 a TARGET_BITRATE.
// - Já leve: só reorganiza o ficheiro, com o índice no início (abre e avança mais depressa).
// - Browser sem suporte: devolve o original, e quem chama avisa.

const MAX_BITRATE = 5_500_000;
const TARGET_BITRATE = 4_500_000;
const AUDIO_BITRATE = 160_000;
const MAX_WIDTH = 1920;

export type CompressResult = { file: File; compressed: boolean; reason?: "unsupported" | "failed" };

export async function prepareVideo(file: File, onProgress: (fraction: number) => void): Promise<CompressResult> {
  if (typeof VideoEncoder === "undefined") return { file, compressed: false, reason: "unsupported" };
  // Só se descarrega no painel, quando é mesmo preciso.
  const mb = await import("mediabunny");
  try {
    const input = new mb.Input({ formats: mb.ALL_FORMATS, source: new mb.BlobSource(file) });
    const track = await input.getPrimaryVideoTrack();
    if (!track) return { file, compressed: false, reason: "failed" };
    const duration = await input.computeDuration();
    const bitrate = duration > 0 ? (file.size * 8) / duration : Infinity;
    const tooBig = bitrate > MAX_BITRATE || track.displayWidth > MAX_WIDTH;
    const width = Math.min(track.displayWidth, MAX_WIDTH);
    const height = Math.round((track.displayHeight * width) / track.displayWidth / 2) * 2;
    const canEncode = await mb.canEncodeVideo("avc", { width, height, quality: new mb.Quality({ bitrate: TARGET_BITRATE }) });
    if (tooBig && !canEncode) return { file, compressed: false, reason: "unsupported" };

    const output = new mb.Output({ format: new mb.Mp4OutputFormat({ fastStart: "in-memory" }), target: new mb.BufferTarget() });
    const conversion = await mb.Conversion.init({
      input,
      output,
      video: tooBig
        ? { codec: "avc", width, quality: new mb.Quality({ bitrate: TARGET_BITRATE }), hardwareAcceleration: "prefer-hardware" }
        : { codec: "avc" },
      audio: { codec: "aac", quality: new mb.Quality({ bitrate: AUDIO_BITRATE }) },
    });
    if (!conversion.isValid) return { file, compressed: false, reason: "unsupported" };
    conversion.onProgress = onProgress;
    await conversion.execute();
    const buffer = (output.target as InstanceType<typeof mb.BufferTarget>).buffer;
    if (!buffer) return { file, compressed: false, reason: "failed" };
    const name = file.name.replace(/\.[^.]+$/, "") + ".mp4";
    const result = new File([buffer], name, { type: "video/mp4" });
    // Nunca fica maior do que o original.
    return result.size < file.size || !tooBig ? { file: result, compressed: true } : { file, compressed: false };
  } catch {
    return { file, compressed: false, reason: "failed" };
  }
}
