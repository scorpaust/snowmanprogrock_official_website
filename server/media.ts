import { createHash, randomUUID } from "node:crypto";
import { and, asc, eq, lt, sql } from "drizzle-orm";
import { mediaFiles, mediaParts, type MediaFile } from "@shared/schema";
import { db } from "./db";

export const PART_SIZE = 4 * 1024 * 1024;

export type MediaKind = "image" | "video" | "digital" | "avatar";
export type Owner = { type: "staff" | "customer" | "import"; id: string | null };

const MB = 1024 * 1024;
export const LIMITS: Record<MediaKind, { max: number; types: string[]; visibility: "public" | "private" }> = {
  image: { max: 20 * MB, types: ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"], visibility: "public" },
  avatar: { max: 5 * MB, types: ["image/jpeg", "image/png", "image/webp"], visibility: "public" },
  video: { max: 200 * MB, types: ["video/mp4", "video/webm", "video/quicktime"], visibility: "public" },
  // Música paga: nunca sai pelo endereço público.
  digital: { max: 500 * MB, types: ["application/zip", "audio/mpeg", "audio/flac", "audio/wav", "audio/mp4", "audio/ogg"], visibility: "private" },
};

export class MediaError extends Error {
  constructor(public status: number, public code: string) {
    super(code);
  }
}

// O tipo vem dos primeiros bytes, não do nome nem do que o browser diz.
export function detectType(buf: Uint8Array): string | null {
  const b = Buffer.from(buf.subarray(0, 64));
  const ascii = (a: number, z: number) => b.toString("latin1", a, z);
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (ascii(0, 8) === "\x89PNG\r\n\x1a\n") return "image/png";
  if (ascii(0, 6) === "GIF87a" || ascii(0, 6) === "GIF89a") return "image/gif";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WAVE") return "audio/wav";
  if (ascii(4, 8) === "ftyp") {
    const brand = ascii(8, 12);
    if (brand === "avif" || brand === "avis") return "image/avif";
    if (brand === "qt  ") return "video/quicktime";
    if (brand.startsWith("M4A")) return "audio/mp4";
    return "video/mp4";
  }
  if (ascii(0, 4) === "\x1aE\xdf\xa3") return "video/webm";
  if (ascii(0, 4) === "OggS") return "audio/ogg";
  if (ascii(0, 4) === "fLaC") return "audio/flac";
  if (ascii(0, 4) === "PK\x03\x04") return "application/zip";
  if (ascii(0, 3) === "ID3" || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) return "audio/mpeg";
  return null;
}

// Netlify Blobs no site; memória nos testes.
export interface BlobStore {
  set(key: string, data: ArrayBuffer): Promise<void>;
  get(key: string): Promise<ArrayBuffer | null>;
  delete(key: string): Promise<void>;
}

let store: BlobStore | undefined;
let strongReads = false;
let injected = false;
export const mediaStoreName = () => process.env.MEDIA_STORE || "media-preview";
/** Só para funções do formato novo, onde a leitura imediata é permitida. */
export function useStrongReads() {
  strongReads = true;
  if (!injected) store = undefined;
}
export function setBlobStore(s: BlobStore) {
  store = s;
  injected = true;
}
export async function blobs(): Promise<BlobStore> {
  if (!store) {
    const { getStore } = await import("@netlify/blobs");
    // Sem nome definido, usa o armazém de teste: produção tem de o pedir de propósito.
    // A leitura imediata ("strong") só existe nas funções do formato novo (objects.ts).
    const s = getStore({ name: mediaStoreName(), ...(strongReads && { consistency: "strong" as const }) });
    store = {
      set: async (k, d) => void (await s.set(k, d)),
      get: (k) => s.get(k, { type: "arrayBuffer" }),
      delete: (k) => s.delete(k),
    };
  }
  return store;
}
const partKey = (id: string, n: number) => `files/${id}/${n}`;

export async function startUpload(kind: MediaKind, size: number, owner: Owner, id: string = randomUUID()) {
  const limit = LIMITS[kind];
  if (!Number.isSafeInteger(size) || size <= 0) throw new MediaError(400, "invalid_size");
  if (size > limit.max) throw new MediaError(413, "too_large");
  const parts = Math.ceil(size / PART_SIZE);
  // Uma importação que falhou a meio recomeça do zero.
  if (owner.type === "import") {
    await db.delete(mediaFiles).where(and(eq(mediaFiles.id, id), eq(mediaFiles.ownerType, "import"), eq(mediaFiles.status, "uploading")));
  }
  await db.insert(mediaFiles).values({
    id, kind, ownerType: owner.type, ownerId: owner.id, size, parts, visibility: limit.visibility,
  });
  return { id, partSize: PART_SIZE, parts, max: limit.max };
}

async function ownedUpload(id: string, owner: Owner): Promise<MediaFile> {
  const [file] = await db.select().from(mediaFiles).where(eq(mediaFiles.id, id));
  if (!file || file.ownerType !== owner.type || (owner.type !== "import" && file.ownerId !== owner.id)) {
    throw new MediaError(404, "not_found");
  }
  if (file.status !== "uploading") throw new MediaError(409, "already_complete");
  return file;
}

export async function putPart(id: string, n: number, data: Buffer, sha256: string | undefined, owner: Owner) {
  const file = await ownedUpload(id, owner);
  if (!Number.isInteger(n) || n < 0 || n >= file.parts) throw new MediaError(400, "invalid_part");
  const expected = n === file.parts - 1 ? Number(file.size) - n * PART_SIZE : PART_SIZE;
  if (data.length !== expected) throw new MediaError(400, "wrong_part_size");
  const actual = createHash("sha256").update(data).digest("hex");
  if (sha256 !== actual) throw new MediaError(400, "checksum_mismatch");
  let mime: string | null = null;
  if (n === 0) {
    mime = detectType(data);
    if (!mime || !LIMITS[file.kind as MediaKind].types.includes(mime)) throw new MediaError(415, "type_not_allowed");
  }
  const copy = data.buffer.slice(data.byteOffset, data.byteOffset + data.length) as ArrayBuffer;
  await (await blobs()).set(partKey(id, n), copy);
  // Repetir uma parte (retoma) substitui a anterior.
  await db.insert(mediaParts).values({ fileId: id, n, size: data.length, sha256: actual })
    .onConflictDoUpdate({ target: [mediaParts.fileId, mediaParts.n], set: { size: data.length, sha256: actual } });
  // O tipo fica guardado já: no fim não é preciso ler o armazém outra vez.
  if (mime) await db.update(mediaFiles).set({ mime }).where(eq(mediaFiles.id, id));
}

export async function completeUpload(id: string, owner: Owner) {
  const file = await ownedUpload(id, owner);
  const parts = await db.select().from(mediaParts).where(eq(mediaParts.fileId, id)).orderBy(asc(mediaParts.n));
  const total = parts.reduce((sum, p) => sum + p.size, 0);
  if (parts.length !== file.parts || total !== Number(file.size)) throw new MediaError(409, "missing_parts");
  // Cada parte já foi confirmada; esta soma junta as somas das partes.
  const sha256 = createHash("sha256").update(parts.map((p) => p.sha256).join("")).digest("hex");
  await db.update(mediaFiles).set({ status: "ready", sha256, completedAt: new Date() }).where(eq(mediaFiles.id, id));
  return { path: `/objects/uploads/${id}`, mime: file.mime, size: Number(file.size) };
}

export async function getReadyFile(id: string): Promise<MediaFile | undefined> {
  const [file] = await db.select().from(mediaFiles).where(and(eq(mediaFiles.id, id), eq(mediaFiles.status, "ready")));
  return file;
}

export async function listReadyFiles() {
  return db.select({ id: mediaFiles.id, kind: mediaFiles.kind, mime: mediaFiles.mime, size: mediaFiles.size, parts: mediaFiles.parts, sha256: mediaFiles.sha256, visibility: mediaFiles.visibility })
    .from(mediaFiles).where(eq(mediaFiles.status, "ready")).orderBy(asc(mediaFiles.id));
}

export async function readPart(id: string, n: number): Promise<ArrayBuffer | null> {
  return (await blobs()).get(partKey(id, n));
}

export const idFromPath = (path: string | null | undefined) =>
  /^\/objects\/uploads\/([0-9a-f-]{36})$/.exec(path ?? "")?.[1];

// Um caminho só pode ser usado por quem o enviou, ou pela equipa para ficheiros da equipa.
export async function assertUsable(path: string, owner: Owner, kinds: MediaKind[]) {
  const id = idFromPath(path);
  const file = id ? await getReadyFile(id) : undefined;
  const mine = file && (owner.type === "staff" ? file.ownerType !== "customer" : file.ownerType === owner.type && file.ownerId === owner.id);
  if (!file || !mine || !kinds.includes(file.kind as MediaKind)) throw new MediaError(400, "invalid_file");
}

// Responde a um pedido de leitura. Partes de 4 MB: o browser pede a seguinte.
export async function serveFile(file: MediaFile, rangeHeader: string | null): Promise<Response> {
  const size = Number(file.size);
  const headers: Record<string, string> = {
    "Content-Type": file.mime || "application/octet-stream",
    "Accept-Ranges": "bytes",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "public, max-age=86400",
    // O endereço de um ficheiro nunca muda de conteúdo: a CDN do Netlify pode guardá-lo.
    "Netlify-CDN-Cache-Control": "public, durable, max-age=31536000, immutable",
    ETag: `"${file.sha256}"`,
  };
  const range = rangeHeader?.match(/^bytes=(\d*)-(\d*)$/);
  if (range && (range[1] || range[2])) {
    const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
    if (start >= size) return new Response(null, { status: 416, headers: { ...headers, "Content-Range": `bytes */${size}` } });
    const n = Math.floor(start / PART_SIZE);
    const wanted = range[1] && range[2] ? Number(range[2]) : size - 1;
    const end = Math.min(wanted, (n + 1) * PART_SIZE - 1, size - 1);
    const part = await readPart(file.id, n);
    if (!part) return new Response("Not found", { status: 404 });
    return new Response(part.slice(start - n * PART_SIZE, end + 1 - n * PART_SIZE), {
      status: 206, headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(end - start + 1) },
    });
  }
  // A Netlify só envia até 20 MB numa resposta inteira.
  if (size > 20 * MB) return new Response(null, { status: 416, headers: { ...headers, "Content-Range": `bytes */${size}` } });
  let n = 0;
  const body = new ReadableStream({
    async pull(controller) {
      if (n >= file.parts) return controller.close();
      const part = await readPart(file.id, n++);
      if (!part) return controller.error(new Error("missing part"));
      controller.enqueue(new Uint8Array(part));
    },
  });
  return new Response(body, { headers: { ...headers, "Content-Length": String(size) } });
}

// Apaga envios que ficaram a meio há mais de um dia.
export async function cleanupUploads() {
  const old = await db.select().from(mediaFiles)
    .where(and(eq(mediaFiles.status, "uploading"), lt(mediaFiles.createdAt, sql`now() - interval '24 hours'`))).limit(100);
  const s = await blobs();
  for (const file of old) {
    for (let n = 0; n < file.parts; n++) await s.delete(partKey(file.id, n));
    await db.delete(mediaFiles).where(eq(mediaFiles.id, file.id));
  }
  return old.length;
}
