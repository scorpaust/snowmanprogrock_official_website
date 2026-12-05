import { createServer } from "node:http";
import { createApp } from "./app";
import { log, serveStatic, setupVite } from "./vite";

// Só para trabalhar no computador. No Netlify corre netlify/functions/api.ts.
async function main() {
  const app = createApp({ production: process.env.NODE_ENV === "production" });
  const server = createServer(app);
  if (app.get("env") === "development") await setupVite(app, server);
  else serveStatic(app);

  const port = Number(process.env.PORT || 5000);
  server.listen(port, () => log(`serving on port ${port}`));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
