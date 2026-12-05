// Descarrega todos os ficheiros do site (incluindo os pagos) para backups/media/.
// Uso: npm run media:backup -- <endereço do site>   (precisa do SESSION_SECRET desse site)
// Ficheiros que já estão na pasta e batem certo não são descarregados outra vez.
import { createHash, createHmac } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const PART = 4 * 1024 * 1024;
const sha = (b) => createHash("sha256").update(b).digest("hex");
// A soma guardada no site é a soma das somas de cada parte de 4 MB.
export const fileChecksum = (buf) => {
  const hashes = [];
  for (let i = 0; i < buf.length; i += PART) hashes.push(sha(buf.subarray(i, i + PART)));
  return sha(hashes.join(""));
};

async function main() {
  const site = process.argv[2];
  if (!site || !process.env.SESSION_SECRET) {
    console.error("Uso: npm run media:backup -- <endereço do site> (com SESSION_SECRET desse site)");
    process.exit(2);
  }
  const headers = { "x-backup-token": createHmac("sha256", process.env.SESSION_SECRET).update("media-backup").digest("hex") };
  const res = await fetch(`${site}/api/media/backup`, { headers });
  if (!res.ok) throw new Error(`Lista recusada (${res.status}). O SESSION_SECRET é o deste site?`);
  const files = await res.json();
  const dir = path.join("backups", "media");
  mkdirSync(dir, { recursive: true });
  let fetched = 0, kept = 0;
  for (const f of files) {
    const out = path.join(dir, f.id);
    if (existsSync(out) && fileChecksum(readFileSync(out)) === f.sha256) { kept++; continue; }
    const parts = [];
    for (let n = 0; n < f.parts; n++) {
      const r = await fetch(`${site}/api/media/backup/${f.id}/parts/${n}`, { headers });
      if (!r.ok) throw new Error(`${f.id} parte ${n}: ${r.status}`);
      parts.push(Buffer.from(await r.arrayBuffer()));
    }
    const buf = Buffer.concat(parts);
    if (buf.length !== Number(f.size) || fileChecksum(buf) !== f.sha256) throw new Error(`${f.id}: o ficheiro chegou diferente`);
    writeFileSync(out, buf);
    fetched++;
  }
  writeFileSync(path.join(dir, "lista.json"), JSON.stringify(files, null, 2));
  console.log(`${files.length} ficheiros: ${fetched} descarregados, ${kept} já estavam iguais. Pasta: ${dir}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) main().catch((e) => { console.error(e.message); process.exit(1); });
