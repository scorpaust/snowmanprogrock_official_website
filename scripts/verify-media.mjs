// Compara os ficheiros referidos no SQL com uma pasta descarregada do Replit.
// Uso: node scripts/verify-media.mjs <ficheiro.sql> <pasta> [manifesto.json]
import { createHash } from "node:crypto";
import { createReadStream, existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

export function findReferences(sql) {
  const refs = new Map();
  let table = null;
  for (const line of sql.split(/\r?\n/)) {
    const copy = line.match(/^COPY (\S+) \(/);
    if (copy) { table = copy[1]; continue; }
    if (line === "\.") { table = null; continue; }
    if (!table) continue;
    for (const [, id] of line.matchAll(/\/objects\/uploads\/([0-9a-f-]{36})/g)) {
      if (!refs.has(id)) refs.set(id, []);
      refs.get(id).push(`${table}:${line.split("\t", 1)[0]}`);
    }
  }
  return refs;
}

export function detectType(buf) {
  const ascii = (a, b) => buf.toString("latin1", a, b);
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (ascii(0, 8) === "\x89PNG\r\n\x1a\n") return "image/png";
  if (ascii(0, 4) === "GIF8") return "image/gif";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WAVE") return "audio/wav";
  if (ascii(4, 8) === "ftyp") {
    const brand = ascii(8, 12);
    if (brand === "avif") return "image/avif";
    if (brand === "qt  ") return "video/quicktime";
    if (brand.startsWith("M4A")) return "audio/mp4";
    return "video/mp4";
  }
  if (ascii(0, 4) === "\x1aE\xdf\xa3") return "video/webm";
  if (ascii(0, 4) === "OggS") return "application/ogg";
  if (ascii(0, 4) === "fLaC") return "audio/flac";
  if (ascii(0, 4) === "PK\x03\x04") return "application/zip";
  if (ascii(0, 3) === "ID3" || (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0)) return "audio/mpeg";
  return "application/octet-stream";
}

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : e.isFile() ? [path.join(dir, e.name)] : []);
}

async function inspect(file) {
  const hash = createHash("sha256");
  let head = Buffer.alloc(0);
  for await (const chunk of createReadStream(file)) {
    if (head.length < 64) head = Buffer.concat([head, chunk.subarray(0, 64)]);
    hash.update(chunk);
  }
  return { size: statSync(file).size, type: detectType(head), sha256: hash.digest("hex") };
}

export async function verifyMedia(sqlFile, dir) {
  const refs = findReferences(readFileSync(sqlFile, "utf8"));
  const files = walk(dir);
  const found = [], errors = [];
  for (const [id, usedBy] of refs) {
    // O Replit pode acrescentar uma extensão ao descarregar.
    const matches = files.filter((f) => path.parse(f).name === id || path.basename(f) === id);
    if (matches.length !== 1) {
      errors.push(`${matches.length ? "Repetido" : "Em falta"}: ${id} (usado em ${usedBy.join(", ")})`);
      continue;
    }
    const info = await inspect(matches[0]);
    if (info.size === 0) errors.push(`Vazio: ${id} (usado em ${usedBy.join(", ")})`);
    else found.push({ id, usedBy, file: path.relative(dir, matches[0]), ...info });
  }
  return { expected: refs.size, found, errors };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  const [sqlFile, dir, out] = process.argv.slice(2);
  if (!sqlFile || !dir || !existsSync(sqlFile) || !existsSync(dir)) {
    console.error("Uso: node scripts/verify-media.mjs <ficheiro.sql> <pasta> [manifesto.json]");
    process.exit(2);
  }
  const r = await verifyMedia(sqlFile, dir);
  if (out) writeFileSync(out, JSON.stringify(r.found, null, 2));
  console.log(`${r.found.length} de ${r.expected} ficheiros confirmados`);
  r.errors.forEach((e) => console.error(e));
  process.exit(r.errors.length || r.expected === 0 ? 1 : 0);
}
