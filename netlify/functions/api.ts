import type { Handler } from "@netlify/functions";
import { connectLambda } from "@netlify/blobs";
import serverless from "serverless-http";
import { createApp } from "../../server/app";

const run = serverless(createApp({ production: true }), { binary: ["image/*", "video/*", "audio/*", "application/octet-stream", "application/zip"] });

// O Netlify reescreve o endereço; o Express precisa do original.
export const handler: Handler = async (event, context) => {
  context.callbackWaitsForEmptyEventLoop = false;
  // Neste formato de função, o armazém de ficheiros precisa dos dados do pedido.
  if ((event as any).blobs) connectLambda(event as any);
  const path = event.rawUrl ? new URL(event.rawUrl).pathname : event.path;
  return (await run({ ...event, path: path.replace(/^\/\.netlify\/functions\/api(?=\/|$)/, "/api") }, context)) as any;
};
