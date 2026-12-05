// Aplica as migrações que faltam, por ordem, cada uma uma só vez.
// Uso: npm run db:migrate   (lê DATABASE_URL)
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const DEFAULT_DIR = path.resolve(import.meta.dirname, "../database/migrations");
const LOCK = 727001;

// `exec` corre texto com vários comandos; `query` corre um só, com valores.
export async function migrate({ exec, query }, dir = DEFAULT_DIR) {
  const names = readdirSync(dir).filter((n) => /^\d+_[a-z0-9_-]+$/.test(n)).sort();
  const applied = [];
  await exec("BEGIN");
  try {
    // Duas publicações ao mesmo tempo esperam uma pela outra.
    await query("SELECT pg_advisory_xact_lock($1)", [LOCK]);
    await exec("CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())");
    const { rows } = await query("SELECT name, checksum FROM schema_migrations");
    const done = new Map(rows.map((r) => [r.name, r.checksum]));
    for (const name of names) {
      const sql = readFileSync(path.join(dir, name, "migration.sql"), "utf8").replace(/\r\n/g, "\n");
      const checksum = createHash("sha256").update(sql).digest("hex");
      if (done.has(name)) {
        if (done.get(name) !== checksum) throw new Error(`A migração ${name} mudou depois de aplicada`);
        continue;
      }
      await exec(sql);
      await query("INSERT INTO schema_migrations (name, checksum) VALUES ($1, $2)", [name, checksum]);
      applied.push(name);
    }
    await exec("COMMIT");
  } catch (error) {
    await exec("ROLLBACK");
    throw error;
  }
  return applied;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  if (!process.env.DATABASE_URL) {
    console.error("Falta DATABASE_URL");
    process.exit(2);
  }
  const { default: pg } = await import("pg");
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  try {
    await client.connect();
    const run = (text, values) => client.query(text, values);
    const applied = await migrate({ exec: run, query: run });
    console.log(applied.length ? `Aplicadas: ${applied.join(", ")}` : "Nada a aplicar.");
  } catch (error) {
    console.error(`Migração cancelada: ${error.message}`);
    process.exitCode = 1;
  } finally {
    await client.end();
  }
}
