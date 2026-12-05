import { ApiError, apiRequest } from "./queryClient";

const hex = (buf: ArrayBuffer) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
const sha256 = async (data: BufferSource) => hex(await crypto.subtle.digest("SHA-256", data));

async function fetchPart(url: string): Promise<ArrayBuffer> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, { credentials: "include" }).catch(() => null);
    if (res?.ok) return res.arrayBuffer();
    if (res && res.status < 500) throw new ApiError(res.status, "download_failed");
    if (attempt >= 3) throw new ApiError(res?.status ?? 0, "download_failed");
    await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
  }
}

// Descarrega por partes, confirma que ficou igual ao original e guarda no computador.
export async function downloadPurchase(orderItemId: string, onProgress: (fraction: number) => void) {
  const token = await (await apiRequest("POST", `/api/customer/downloads/${orderItemId}/generate-token`, {})).json();
  const info = await (await apiRequest("GET", `/api/downloads/${token.token}`)).json() as
    { name: string; mime: string; parts: number; sha256: string };
  const parts: ArrayBuffer[] = new Array(info.parts);
  const hashes: string[] = new Array(info.parts);
  let next = 0;
  let done = 0;
  await Promise.all(Array.from({ length: Math.min(3, info.parts) }, async () => {
    while (next < info.parts) {
      const n = next++;
      parts[n] = await fetchPart(`/api/downloads/${token.token}/parts/${n}`);
      hashes[n] = await sha256(parts[n]);
      onProgress(++done / info.parts);
    }
  }));
  if ((await sha256(new TextEncoder().encode(hashes.join("")))) !== info.sha256) throw new ApiError(0, "checksum_mismatch");
  const url = URL.createObjectURL(new Blob(parts, { type: info.mime }));
  const a = Object.assign(document.createElement("a"), { href: url, download: info.name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return token.downloadsRemaining as number;
}
