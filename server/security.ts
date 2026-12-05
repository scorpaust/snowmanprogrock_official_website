import { createHmac } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { sql } from "drizzle-orm";
import { db } from "./db";

// Recusa alterações pedidas por outros sites. O Stripe usa assinatura própria.
export function requireSameOrigin(req: Request, res: Response, next: NextFunction) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method) || req.path === "/api/stripe-webhook") return next();
  const origin = req.get("origin");
  let allowed = req.get("sec-fetch-site") !== "cross-site";
  if (origin) {
    try {
      allowed = new URL(origin).host === req.get("host");
    } catch {
      allowed = false;
    }
  }
  if (!allowed) return res.status(403).json({ error: "Origin not allowed" });
  next();
}

export function clientIp(req: Request): string {
  // No Netlify, só este cabeçalho é de confiança: é o Netlify que o escreve.
  const netlify = req.app.get("trust proxy") ? req.get("x-nf-client-connection-ip") : undefined;
  return netlify || req.ip || "unknown";
}

const keyFor = (name: string, who: string) =>
  createHmac("sha256", process.env.SESSION_SECRET!).update(`${name}:${who}`).digest("hex");

// Gasta uma tentativa. Um só comando SQL: pedidos ao mesmo tempo não furam o limite.
export async function takeHit(name: string, who: string, limit: number, seconds: number): Promise<boolean> {
  const result = await db.execute(sql`
    INSERT INTO rate_limits (key, hits, resets_at)
    VALUES (${keyFor(name, who)}, 1, now() + make_interval(secs => ${seconds}))
    ON CONFLICT (key) DO UPDATE SET
      hits = CASE WHEN rate_limits.resets_at <= now() THEN 1 ELSE rate_limits.hits + 1 END,
      resets_at = CASE WHEN rate_limits.resets_at <= now() THEN excluded.resets_at ELSE rate_limits.resets_at END
    RETURNING hits`);
  return Number((result.rows[0] as any).hits) <= limit;
}

export async function giveHitBack(name: string, who: string) {
  await db.execute(sql`UPDATE rate_limits SET hits = greatest(hits - 1, 0) WHERE key = ${keyFor(name, who)}`);
}

const LOGIN = { name: "login", limit: 10, seconds: 15 * 60 };

// Só as entradas falhadas contam: quando a entrada resulta, a tentativa é devolvida.
export async function limitLogin(req: Request, res: Response, next: NextFunction) {
  try {
    const ip = clientIp(req);
    if (!(await takeHit(LOGIN.name, ip, LOGIN.limit, LOGIN.seconds))) {
      return res.status(429).json({ error: "Too many attempts" });
    }
    res.locals.loginSucceeded = () => giveHitBack(LOGIN.name, ip);
    next();
  } catch (error) {
    next(error);
  }
}
