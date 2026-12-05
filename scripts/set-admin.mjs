// Cria um administrador, ou muda a palavra-passe de um que já existe e ativa-o.
// Uso: node scripts/set-admin.mjs <utilizador> <email>   (lê DATABASE_URL)
// A palavra-passe é pedida no ecrã e nunca fica guardada em texto.
import path from "node:path";
import bcrypt from "bcryptjs";

export const MIN_PASSWORD = 12;

export async function setAdmin(db, { username, email, password }) {
  if (!username || !email || !email.includes("@")) throw new Error("Falta o utilizador ou o email");
  if (password.length < MIN_PASSWORD) throw new Error(`A palavra-passe precisa de ${MIN_PASSWORD} caracteres ou mais`);
  // O bcrypt ignora tudo depois de 72 bytes.
  if (Buffer.byteLength(password) > 72) throw new Error("A palavra-passe é demasiado longa");
  const hash = await bcrypt.hash(password, 12);
  const { rows } = await db.query(
    `INSERT INTO users (username, email, password, role, is_active) VALUES ($1, $2, $3, 'admin', 1)
     ON CONFLICT (username) DO UPDATE SET email = excluded.email, password = excluded.password, role = 'admin', is_active = 1
     RETURNING (xmax = 0) AS created`, [username, email, hash]);
  // As sessões abertas com a palavra-passe antiga deixam de valer.
  await db.query(
    `DELETE FROM user_sessions WHERE sess->>'userId' = (SELECT id FROM users WHERE username = $1)`, [username]);
  return rows[0].created ? "criado" : "atualizado";
}

// Lê sem mostrar no ecrã.
function askHidden(question) {
  return new Promise((resolve, reject) => {
    if (!process.stdin.isTTY) return reject(new Error("Corre este comando num terminal"));
    process.stdout.write(question);
    process.stdin.setRawMode(true).setEncoding("utf8").resume();
    let value = "";
    const finish = (done) => {
      process.stdin.setRawMode(false).pause().removeListener("data", onData);
      process.stdout.write("\n");
      done();
    };
    const onData = (text) => {
      for (const c of text) {
        if (c === "\r" || c === "\n") return finish(() => resolve(value));
        if (c === "\u0003") return finish(() => reject(new Error("Cancelado")));
        value = c === "\u007f" || c === "\b" ? value.slice(0, -1) : value + c;
      }
    };
    process.stdin.on("data", onData);
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  const [username, email] = process.argv.slice(2);
  if (!username || !email || !process.env.DATABASE_URL) {
    console.error("Uso: node scripts/set-admin.mjs <utilizador> <email> (com DATABASE_URL definido)");
    process.exit(2);
  }
  const { default: pg } = await import("pg");
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  try {
    const password = await askHidden("Nova palavra-passe: ");
    if (password !== (await askHidden("Repete a palavra-passe: "))) throw new Error("As palavras-passe são diferentes");
    await client.connect();
    console.log(`Administrador ${await setAdmin(client, { username, email, password })}.`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  } finally {
    await client.end();
  }
}
