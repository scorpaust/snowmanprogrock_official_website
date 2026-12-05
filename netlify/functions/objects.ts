import type { Config } from "@netlify/functions";
import { getReadyFile, serveFile, useStrongReads } from "../../server/media";

// Aqui a leitura imediata é permitida: uma foto acabada de enviar aparece logo.
useStrongReads();

// Entrega fotos e vídeos. Os ficheiros pagos (privados) respondem como se não existissem.
export default async (req: Request) => {
  const id = /^\/objects\/uploads\/([0-9a-f-]{36})$/.exec(new URL(req.url).pathname)?.[1];
  if (!id || !["GET", "HEAD"].includes(req.method)) return new Response("Not found", { status: 404 });
  const file = await getReadyFile(id);
  if (!file || file.visibility !== "public") return new Response("Not found", { status: 404 });
  if (req.headers.get("if-none-match") === `"${file.sha256}"`) return new Response(null, { status: 304 });
  return serveFile(file, req.headers.get("range"));
};

export const config: Config = { path: "/objects/*" };
