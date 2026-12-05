import { PGlite } from "@electric-sql/pglite";

// Postgres verdadeiro, em memória: cada teste começa com uma base vazia.
export const createTestDb = () => PGlite.create();
