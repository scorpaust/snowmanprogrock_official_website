// Envia para o site os ficheiros descarregados do Replit, com os mesmos endereços.
// Uso: node scripts/import-media.mjs <manifesto.json> <pasta> <endereço do site>
// Precisa de SESSION_SECRET igual ao do site e de DATABASE_URL da mesma base.
import { createHash, createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";

const PART = 4 * 1024 * 1024;

export function kindFor(entry, digitalIds) {
  if (digitalIds.has(entry.id)) return "digital";
  if (entry.type.startsWith("video/")) return "video";
  return "image";
}

async function main() {
  const [manifestFile, dir, site] = process.argv.slice(2);
  if (!manifestFile || !dir || !site || !process.env.SESSION_SECRET || !process.env.DATABASE_URL) {
    console.error("Uso: node scripts/import-media.mjs <manifesto.json> <pasta> <site> (com SESSION_SECRET e DATABASE_URL)");
    process.exit(2);
  }
  const token = createHmac("sha256", process.env.SESSION_SECRET).update("media-import").digest("hex");
  const headers = { "x-import-token": token, origin: site };
  const { default: pg } = await import("pg");
  const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  const digital = new Set((await db.query("select digital_file_url from products where digital_file_url is not null")).rows
    .map((r) => r.digital_file_url.split("/").pop()));
  const done = new Set((await db.query("select id from media_files where status = 'ready'")).rows.map((r) => r.id));
  await db.end();

  const entries = JSON.parse(readFileSync(manifestFile, "utf8"));
  let ok = 0;
  for (const entry of entries) {
    if (done.has(entry.id)) { ok++; continue; }
    const data = readFileSync(path.join(dir, entry.file));
    if (createHash("sha256").update(data).digest("hex") !== entry.sha256) throw new Error(`${entry.id}: o ficheiro mudou desde a verificação`);
    const kind = kindFor(entry, digital);
    const start = await fetch(`${site}/api/media/uploads`, {
      method: "POST", headers: { ...headers, "content-type": "application/json" }, body: JSON.stringify({ id: entry.id, kind, size: data.length }),
    });
    if (start.status !== 201) throw new Error(`${entry.id}: início recusado (${start.status} ${await start.text()})`);
    const { parts } = await start.json();
    for (let n = 0; n < parts; n++) {
      const body = data.subarray(n * PART, (n + 1) * PART);
      const sha = createHash("sha256").update(body).digest("hex");
      for (let attempt = 0; ; attempt++) {
        const r = await fetch(`${site}/api/media/uploads/${entry.id}/parts/${n}`, {
          method: "PUT", headers: { ...headers, "content-type": "application/octet-stream", "x-part-sha256": sha }, body,
        }).catch((e) => ({ status: 0, text: async () => e.message }));
        if (r.status === 204) break;
        if (attempt >= 3 || (r.status >= 400 && r.status < 500)) throw new Error(`${entry.id} parte ${n}: ${r.status} ${await r.text()}`);
        await new Promise((res) => setTimeout(res, 2000 * (attempt + 1)));
      }
    }
    const end = await fetch(`${site}/api/media/uploads/${entry.id}/complete`, { method: "POST", headers: { ...headers, "content-type": "application/json" }, body: "{}" });
    if (!end.ok) throw new Error(`${entry.id}: fim recusado (${end.status})`);
    console.log(`${++ok}/${entries.length} ${entry.id} ${kind} ${(data.length / 1e6).toFixed(1)} MB`);
  }
  console.log(`${ok} de ${entries.length} ficheiros no site.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) main().catch((e) => { console.error(e.message); process.exit(1); });
