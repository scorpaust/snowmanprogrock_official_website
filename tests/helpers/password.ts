import { randomBytes } from "node:crypto";

// Credencial dos testes, nova em cada corrida e só usada na base em memória: nada fica escrito no código.
export const TEST_PASSWORD = randomBytes(18).toString("base64url");
