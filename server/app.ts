import connectPgSimple from "connect-pg-simple";
import express, { type NextFunction, type Request, type Response } from "express";
import session from "express-session";
import { pool } from "./db";
import { registerRoutes } from "./routes";
import { requireSameOrigin } from "./security";

export function createApp({ production }: { production: boolean }) {
  if (!process.env.SESSION_SECRET) throw new Error("SESSION_SECRET environment variable is required");
  const app = express();
  app.disable("x-powered-by");
  if (production) app.set("trust proxy", 1);

  app.use(requireSameOrigin);

  // O Stripe assina o corpo original: tem de chegar sem ser lido como JSON.
  app.use("/api/stripe-webhook", express.raw({ type: "application/json" }));
  app.use(express.json());
  app.use(express.urlencoded({ extended: false }));

  const PgSessionStore = connectPgSimple(session);
  app.use(session({
    // A tabela vem das migrações. Sem relógio interno: as funções não ficam ligadas.
    store: new PgSessionStore({ pool, tableName: "user_sessions", pruneSessionInterval: false }),
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: { secure: production, httpOnly: true, sameSite: "lax", maxAge: 1000 * 60 * 60 * 24 * 7 },
  }));

  app.use((req, res, next) => {
    const start = Date.now();
    const { method, path } = req;
    // Nunca regista o conteúdo: pode ter dados pessoais.
    res.on("finish", () => console.log(`${method} ${path} ${res.statusCode} ${Date.now() - start}ms`));
    next();
  });

  registerRoutes(app);

  app.use(["/api", "/objects"], (_req, res) => res.status(404).json({ error: "Not found" }));

  app.use((err: any, _req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) return next(err);
    const status = err.status || err.statusCode || 500;
    if (status >= 500) console.error(err);
    res.status(status).json({ error: status >= 500 ? "Internal Server Error" : err.message });
  });
  return app;
}
