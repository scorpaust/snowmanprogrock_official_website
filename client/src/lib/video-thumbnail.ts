import { uploadFile } from "./upload";

// Tira uma imagem do vídeo (por defeito, ao fim de 1 segundo) e envia-a como miniatura.
export async function createVideoThumbnail(videoPath: string, atSeconds = 1): Promise<string> {
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.src = videoPath;
  await new Promise<void>((resolve, reject) => {
    video.onloadedmetadata = () => resolve();
    video.onerror = () => reject(new Error("video_unreadable"));
  });
  video.currentTime = Math.min(atSeconds, Math.max(0, video.duration - 0.1));
  await new Promise<void>((resolve, reject) => {
    video.onseeked = () => resolve();
    video.onerror = () => reject(new Error("video_unreadable"));
  });
  // No máximo 1280 px de largura: chega para a galeria e fica leve.
  const scale = Math.min(1, 1280 / video.videoWidth);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(video.videoWidth * scale);
  canvas.height = Math.round(video.videoHeight * scale);
  canvas.getContext("2d")!.drawImage(video, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
  video.removeAttribute("src");
  video.load();
  if (!blob) throw new Error("thumbnail_failed");
  return uploadFile(new File([blob], "miniatura.jpg", { type: "image/jpeg" }), "image", () => {});
}
