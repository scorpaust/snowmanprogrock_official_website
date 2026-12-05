import { ApiError, apiRequest } from "./queryClient";

export type UploadKind = "image" | "video" | "digital" | "avatar";

const hex = (buf: ArrayBuffer) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");

async function putWithRetry(url: string, body: ArrayBuffer, sha: string) {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(url, {
        method: "PUT", body, credentials: "include",
        headers: { "Content-Type": "application/octet-stream", "X-Part-Sha256": sha },
      });
      if (res.ok) return;
      const message = (await res.json().catch(() => ({}))).error || res.statusText;
      // Erros do pedido não melhoram ao repetir.
      if (res.status < 500 && res.status !== 429) throw new ApiError(res.status, message);
      if (attempt >= 3) throw new ApiError(res.status, message);
    } catch (error) {
      if (error instanceof ApiError || attempt >= 3) throw error;
    }
    await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
  }
}

// Envia em partes de 4 MB e devolve o caminho /objects/uploads/<id>.
export async function uploadFile(file: File, kind: UploadKind, onProgress: (fraction: number) => void): Promise<string> {
  const start = await apiRequest("POST", "/api/media/uploads", { kind, size: file.size });
  const { id, partSize, parts } = (await start.json()) as { id: string; partSize: number; parts: number };
  let done = 0;
  let next = 0;
  // Três partes de cada vez: mais rápido, sem encher a memória.
  await Promise.all(Array.from({ length: Math.min(3, parts) }, async () => {
    while (next < parts) {
      const n = next++;
      const body = await file.slice(n * partSize, (n + 1) * partSize).arrayBuffer();
      const sha = hex(await crypto.subtle.digest("SHA-256", body));
      await putWithRetry(`/api/media/uploads/${id}/parts/${n}`, body, sha);
      onProgress(++done / parts);
    }
  }));
  const done2 = await apiRequest("POST", `/api/media/uploads/${id}/complete`, {});
  return ((await done2.json()) as { path: string }).path;
}
