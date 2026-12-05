import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "@shared/schema";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL environment variable is required");
}

// Poucas ligações: cada função do Netlify tem o seu próprio grupo.
export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 3 });
export const db = drizzle(pool, { schema });
