// Cópia de segurança da base de dados, e recuperação para uma base nova e vazia.
// Uso: npm run db:backup                        -> backups/db-<data>.json.gz
//      npm run db:restore -- <ficheiro.json.gz>  -> repõe numa base vazia (DATABASE_URL)
// A Neon grátis só guarda 6 horas de histórico: estas cópias cobrem o resto.
import { gunzipSync, gzipSync } from "node:zlib";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

// Pela ordem das ligações entre tabelas. Sessões e contadores de tentativas não se copiam.
export const BACKUP_TABLES = ["users", "user_profiles", "categories", "products", "news", "events", "gallery",
  "biography", "band_members", "spotify_settings", "contacts", "shipping_rates", "orders", "order_items",
  "download_tokens", "comments", "stripe_events", "media_files", "media_parts"];

export async function backup(db) {
  const { rows: migrations } = await db.query("SELECT name FROM schema_migrations ORDER BY name");
  const tables = {};
  for (const t of BACKUP_TABLES) {
    // Horas sem fuso horário saem como texto, tal como estão: assim não mudam ao repor.
    const { rows: cols } = await db.query(
      "SELECT column_name, data_type FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1 ORDER BY ordinal_position", [t]);
    const list = cols.map((c) => (c.data_type === "timestamp without time zone" ? `"${c.column_name}"::text AS "${c.column_name}"` : `"${c.column_name}"`));
    tables[t] = (await db.query(`SELECT ${list.join(", ")} FROM "${t}"`)).rows;
  }
  return { version: 1, createdAt: new Date().toISOString(), migrations: migrations.map((m) => m.name), tables };
}

export async function restore(db, data) {
  if (data.version !== 1) throw new Error("Formato de cópia desconhecido");
  const { rows } = await db.query("SELECT name FROM schema_migrations ORDER BY name");
  const have = rows.map((r) => r.name);
  const missing = data.migrations.filter((m) => !have.includes(m));
  if (missing.length) throw new Error(`A base nova ainda não tem estas migrações: ${missing.join(", ")}. Corre npm run db:migrate primeiro.`);
  const counts = {};
  await db.query("BEGIN");
  try {
    for (const t of BACKUP_TABLES) {
      const { rows: used } = await db.query(`SELECT EXISTS (SELECT 1 FROM "${t}") AS used`);
      if (used[0].used) throw new Error(`A base já tem dados (tabela ${t}). Nada foi alterado.`);
    }
    for (const t of BACKUP_TABLES) {
      for (const row of data.tables[t] ?? []) {
        const cols = Object.keys(row);
        await db.query(
          `INSERT INTO "${t}" (${cols.map((c) => `"${c}"`).join(", ")}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(", ")})`,
          cols.map((c) => row[c]),
        );
      }
      const { rows: n } = await db.query(`SELECT count(*)::int AS n FROM "${t}"`);
      if (n[0].n !== (data.tables[t] ?? []).length) throw new Error(`${t}: esperava ${(data.tables[t] ?? []).length}, ficaram ${n[0].n}`);
      counts[t] = n[0].n;
    }
    await db.query("COMMIT");
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  }
  return counts;
}

// Datas e números grandes sobrevivem à ida e volta em JSON.
export const encode = (data) => gzipSync(JSON.stringify(data, (_k, v) => (typeof v === "bigint" ? v.toString() : v)));
export const decode = (buf) => JSON.parse(gunzipSync(buf).toString("utf8"));

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  const [mode, file] = process.argv.slice(2);
  if (!process.env.DATABASE_URL || !["backup", "restore"].includes(mode) || (mode === "restore" && !file)) {
    console.error("Uso: db-backup.mjs backup | db-backup.mjs restore <ficheiro.json.gz> (com DATABASE_URL)");
    process.exit(2);
  }
  const { default: pg } = await import("pg");
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    if (mode === "backup") {
      const data = await backup(client);
      mkdirSync("backups", { recursive: true });
      const out = path.join("backups", `db-${data.createdAt.replace(/[:.]/g, "-")}.json.gz`);
      writeFileSync(out, encode(data));
      console.log(`Cópia guardada em ${out}`);
      console.table(Object.fromEntries(Object.entries(data.tables).map(([t, r]) => [t, r.length])));
    } else {
      console.table(await restore(client, decode(readFileSync(file))));
    }
  } catch (error) {
    console.error(`Cancelado: ${error.message}`);
    process.exitCode = 1;
  } finally {
    await client.end();
  }
}
