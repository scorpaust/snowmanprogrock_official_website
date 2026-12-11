import { randomBytes } from "node:crypto";

// Palavra-passe dos testes, nova em cada corrida: nenhuma credencial fica escrita no código.
export const TEST_PASSWORD = `teste-${randomBytes(12).toString("hex")}`;
