// Importa os dados do SQL do Replit para uma base nova e vazia. Tudo ou nada.
// Uso: node scripts/import-dump.mjs <ficheiro.sql>   (lê DATABASE_URL)
import { readFileSync } from "node:fs";
import path from "node:path";

// A ordem respeita as ligações entre tabelas.
export const TABLES = ["users", "user_profiles", "categories", "products", "news", "events", "gallery",
  "biography", "band_members", "spotify_settings", "contacts", "orders", "order_items",
  "download_tokens", "comments"];
const SKIP = new Set(["seed_meta", "user_sessions"]);
// Não é uma cifra válida: nenhuma palavra-passe entra com isto.
export const LOCKED_PASSWORD = "!";

const ESC = { b: "\b", f: "\f", n: "\n", r: "\r", t: "\t", v: "\v" };
const decode = (v) => (v === "\\N" ? null : v.replace(/\\(.)/g, (_, c) => ESC[c] ?? c));

export function parseDump(sql) {
  const data = new Map();
  let current = null;
  for (const line of sql.split(/\r?\n/)) {
    if (!current) {
      const m = line.match(/^COPY (\w+)\.(\w+) \((.+)\) FROM stdin;$/);
      if (m) current = { schema: m[1], table: m[2], columns: m[3].split(", ").map((c) => c.replaceAll('"', "")), rows: [] };
      continue;
    }
    if (line === "\\.") {
      if (current.schema === "public" && !SKIP.has(current.table)) {
        if (!TABLES.includes(current.table)) throw new Error(`Tabela desconhecida no SQL: ${current.table}`);
        data.set(current.table, current);
      }
      current = null;
      continue;
    }
    const row = line.split("\t").map(decode);
    if (row.length !== current.columns.length) throw new Error(`Linha estragada em ${current.table}`);
    current.rows.push(row);
  }
  if (current) throw new Error(`O SQL acaba a meio da tabela ${current.table}`);
  const missing = TABLES.filter((t) => !data.has(t));
  if (missing.length) throw new Error(`Faltam tabelas no SQL: ${missing.join(", ")}`);
  return data;
}

export async function importDump(db, sql) {
  const data = parseDump(sql);
  const counts = {};
  await db.query("BEGIN");
  try {
    for (const table of TABLES) {
      const { rows } = await db.query(`SELECT EXISTS (SELECT 1 FROM "${table}") AS used`);
      if (rows[0].used) throw new Error(`A base já tem dados (tabela ${table}). Nada foi alterado.`);
    }
    for (const table of TABLES) {
      const { columns, rows } = data.get(table);
      const names = columns.map((c) => `"${c}"`).join(", ");
      const marks = columns.map((_, i) => `$${i + 1}`).join(", ");
      for (const row of rows) {
        const values = [...row];
        if (table === "users") {
          values[columns.indexOf("password")] = LOCKED_PASSWORD;
          values[columns.indexOf("is_active")] = "0";
        }
        await db.query(`INSERT INTO "${table}" (${names}) VALUES (${marks})`, values);
      }
      const result = await db.query(`SELECT count(*)::int AS n FROM "${table}"`);
      const n = result.rows[0].n;
      if (n !== rows.length) throw new Error(`${table}: esperava ${rows.length} registos, ficaram ${n}`);
      counts[table] = n;
    }
    await db.query("COMMIT");
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  }
  return counts;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  const file = process.argv[2];
  if (!file || !process.env.DATABASE_URL) {
    console.error("Uso: node scripts/import-dump.mjs <ficheiro.sql> (com DATABASE_URL definido)");
    process.exit(2);
  }
  const { default: pg } = await import("pg");
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    console.table(await importDump(client, readFileSync(file, "utf8")));
  } catch (error) {
    // Só a mensagem: o detalhe do Postgres pode conter dados pessoais.
    console.error(`Importação cancelada: ${error.message}`);
    process.exitCode = 1;
  } finally {
    await client.end();
  }
}
