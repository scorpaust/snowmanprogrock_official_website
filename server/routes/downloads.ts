import { randomUUID } from "node:crypto";
import type { Express, NextFunction, Request, Response } from "express";
import { and, asc, eq, gt, inArray, sql } from "drizzle-orm";
import { downloadTokens, mediaFiles, orderItems, orders, products } from "@shared/schema";
import { db } from "../db";
import { getReadyFile, idFromPath, readPart } from "../media";

export const MAX_DOWNLOADS = 5;
const TOKEN_MS = 2 * 60 * 60 * 1000;
const PAID = ["paid", "processing", "shipped", "completed"];

type Handler = (req: Request, res: Response) => Promise<unknown>;
const safe = (handler: Handler) => (req: Request, res: Response, next: NextFunction) => handler(req, res).catch(next);

// As compras digitais pagas deste cliente, com o ficheiro guardado no site.
async function purchases(userId: string) {
  return db.select({
    orderItemId: orderItems.id, productId: products.id, productName: orderItems.productName, images: products.images,
    orderNumber: orders.orderNumber, purchaseDate: orders.createdAt, file: products.digitalFileUrl,
  }).from(orderItems)
    .innerJoin(orders, eq(orders.id, orderItems.orderId))
    .innerJoin(products, eq(products.id, orderItems.productId))
    .where(and(eq(orders.userId, userId), inArray(orders.status, PAID), eq(products.type, "digital")))
    .orderBy(asc(orders.createdAt));
}

const fileName = (name: string, mime: string | null) => {
  const ext = { "application/zip": "zip", "audio/mpeg": "mp3", "audio/flac": "flac", "audio/wav": "wav", "audio/mp4": "m4a", "audio/ogg": "ogg" }[mime ?? ""] ?? "bin";
  return `${name.normalize("NFKD").replace(/[^\w .()-]/g, "").trim() || "download"}.${ext}`;
};

async function validToken(req: Request) {
  const userId = req.session.customerUserId;
  if (!userId) return { status: 401 as const };
  const [token] = await db.select().from(downloadTokens).where(eq(downloadTokens.token, req.params.token));
  if (!token || token.userId !== userId) return { status: 404 as const };
  if (token.expiresAt <= new Date()) return { status: 410 as const };
  const [item] = (await purchases(userId)).filter((p) => p.orderItemId === token.orderItemId);
  const file = item && idFromPath(item.file) ? await getReadyFile(idFromPath(item.file)!) : undefined;
  if (!item || !file) return { status: 404 as const };
  return { status: 200 as const, item, file };
}

export function registerDownloadsRoutes(app: Express) {
  app.get("/api/customer/digital-purchases", safe(async (req, res) => {
    const userId = req.session.customerUserId;
    if (!userId) return res.status(401).json({ error: "Not authenticated" });
    const list = await purchases(userId);
    const used = list.length ? await db.select({ id: downloadTokens.orderItemId, n: sql<number>`count(*)::int` }).from(downloadTokens)
      .where(inArray(downloadTokens.orderItemId, list.map((p) => p.orderItemId))).groupBy(downloadTokens.orderItemId) : [];
    const count = new Map(used.map((u) => [u.id, u.n]));
    res.json(list.map((p) => ({
      orderItemId: p.orderItemId, productId: p.productId, productName: p.productName, productImage: p.images?.[0] ?? null,
      orderNumber: p.orderNumber, purchaseDate: p.purchaseDate.toISOString(),
      totalDownloadsUsed: count.get(p.orderItemId) ?? 0, maxDownloads: MAX_DOWNLOADS, hasDigitalFile: !!idFromPath(p.file),
    })));
  }));

  // Cada autorização conta uma vez. Uma autorização ainda válida é devolvida outra vez, sem contar.
  app.post("/api/customer/downloads/:orderItemId/generate-token", safe(async (req, res) => {
    const userId = req.session.customerUserId;
    if (!userId) return res.status(401).json({ error: "Not authenticated" });
    const item = (await purchases(userId)).find((p) => p.orderItemId === req.params.orderItemId);
    if (!item) return res.status(404).json({ error: "Purchase not found or not paid" });
    if (!idFromPath(item.file)) return res.status(409).json({ error: "file_not_ready" });

    const result = await db.transaction(async (tx) => {
      // Pedidos ao mesmo tempo esperam uns pelos outros.
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${"download:" + item.orderItemId}))`);
      const [current] = await tx.select().from(downloadTokens)
        .where(and(eq(downloadTokens.orderItemId, item.orderItemId), gt(downloadTokens.expiresAt, new Date())))
        .orderBy(sql`${downloadTokens.expiresAt} desc`).limit(1);
      const [{ n }] = await tx.select({ n: sql<number>`count(*)::int` }).from(downloadTokens).where(eq(downloadTokens.orderItemId, item.orderItemId));
      if (current) return { token: current, used: n };
      if (n >= MAX_DOWNLOADS) return { limit: true as const, used: n };
      const [token] = await tx.insert(downloadTokens).values({
        orderItemId: item.orderItemId, productId: item.productId, userId, token: randomUUID(),
        downloadsUsed: 1, maxDownloads: MAX_DOWNLOADS, expiresAt: new Date(Date.now() + TOKEN_MS),
      }).returning();
      return { token, used: n + 1 };
    });
    if ("limit" in result) {
      return res.status(403).json({ error: "download_limit", downloadsUsed: result.used, maxDownloads: MAX_DOWNLOADS });
    }
    res.json({ token: result.token.token, expiresAt: result.token.expiresAt.toISOString(), downloadsRemaining: MAX_DOWNLOADS - result.used });
  }));

  app.get("/api/downloads/:token", safe(async (req, res) => {
    const found = await validToken(req);
    if (found.status !== 200) return res.status(found.status).json({ error: "Download not available" });
    const { file, item } = found;
    res.set("Cache-Control", "no-store").json({
      name: fileName(item.productName, file.mime), mime: file.mime, size: Number(file.size), parts: file.parts, sha256: file.sha256,
    });
  }));

  app.get("/api/downloads/:token/parts/:n", safe(async (req, res) => {
    const found = await validToken(req);
    if (found.status !== 200) return res.status(found.status).json({ error: "Download not available" });
    const n = Number(req.params.n);
    if (!Number.isInteger(n) || n < 0 || n >= found.file.parts) return res.status(400).json({ error: "invalid_part" });
    const part = await readPart(found.file.id, n);
    if (!part) return res.status(404).json({ error: "missing_part" });
    res.set({ "Content-Type": "application/octet-stream", "Cache-Control": "no-store" }).send(Buffer.from(part));
  }));
}

export { mediaFiles };
