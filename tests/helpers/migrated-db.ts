import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { createTestDb } from "./db";

const migrations = path.resolve(import.meta.dirname, "../../database/migrations");

export async function createMigratedDb() {
  const db = await createTestDb();
  for (const name of readdirSync(migrations).sort()) {
    await db.exec(readFileSync(path.join(migrations, name, "migration.sql"), "utf8"));
  }
  return db;
}
