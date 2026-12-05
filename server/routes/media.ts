import { createHmac, timingSafeEqual } from "node:crypto";
import express, { type Express, type NextFunction, type Request, type Response } from "express";
import { z } from "zod";
import type { User } from "@shared/schema";
import { requireAuth } from "../auth";
import { completeUpload, getReadyFile, idFromPath, listReadyFiles, readPart, LIMITS, MediaError, PART_SIZE, putPart, startUpload, type MediaKind, type Owner } from "../media";
import { storage } from "../storage";

type Handler = (req: Request, res: Response) => Promise<unknown>;
const safe = (handler: Handler) => (req: Request, res: Response, next: NextFunction) =>
  handler(req, res).catch((error) => (error instanceof MediaError ? res.status(error.status).json({ error: error.code }) : next(error)));

const startSchema = z.object({ kind: z.enum(["image", "video", "digital", "avatar"]), size: z.number().int().positive() });
const raw = express.raw({ type: "application/octet-stream", limit: PART_SIZE });

// Só para trazer os ficheiros antigos do Replit: a chave deriva do segredo do site.
export const importToken = () => createHmac("sha256", process.env.SESSION_SECRET!).update("media-import").digest("hex");
function isImport(req: Request): boolean {
  const given = Buffer.from(String(req.get("x-import-token") ?? ""));
  const expected = Buffer.from(importToken());
  return given.length === expected.length && timingSafeEqual(given, expected);
}

async function whoUploads(req: Request, res: Response, kind?: MediaKind): Promise<Owner | null> {
  if (isImport(req)) return { type: "import", id: null };
  // Quem tem só sessão de cliente envia como cliente; as regras de tipo aplicam-se depois.
  if (!req.session.userId || kind === "avatar") {
    if (!req.session.customerUserId) return res.status(401).json({ error: "login_required" }), null;
    return { type: "customer", id: req.session.customerUserId };
  }
  const user = req.session.userId ? await storage.getUser(req.session.userId) : undefined;
  if (!user || user.isActive !== 1) return res.status(401).json({ error: "Authentication required" }), null;
  if (kind === "digital" && user.role !== "admin") return res.status(403).json({ error: "Admin access required" }), null;
  return { type: "staff", id: user.id };
}

// Só para as cópias de segurança: lê todos os ficheiros, incluindo os pagos.
export const backupToken = () => createHmac("sha256", process.env.SESSION_SECRET!).update("media-backup").digest("hex");
function isBackup(req: Request): boolean {
  const given = Buffer.from(String(req.get("x-backup-token") ?? ""));
  const expected = Buffer.from(backupToken());
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export function registerMediaRoutes(app: Express) {
  app.get("/api/media/backup", safe(async (req, res) => {
    if (!isBackup(req)) return res.status(404).json({ error: "Not found" });
    res.set("Cache-Control", "no-store").json(await listReadyFiles());
  }));

  app.get("/api/media/backup/:id/parts/:n", safe(async (req, res) => {
    if (!isBackup(req)) return res.status(404).json({ error: "Not found" });
    const file = await getReadyFile(req.params.id);
    const n = Number(req.params.n);
    if (!file || !Number.isInteger(n) || n < 0 || n >= file.parts) return res.status(404).json({ error: "Not found" });
    const part = await readPart(file.id, n);
    if (!part) return res.status(404).json({ error: "missing_part" });
    res.set({ "Content-Type": "application/octet-stream", "Cache-Control": "no-store" }).send(Buffer.from(part));
  }));

  app.post("/api/media/uploads", safe(async (req, res) => {
    const input = startSchema.safeParse(req.body);
    if (!input.success) return res.status(400).json({ error: "invalid_upload" });
    const owner = await whoUploads(req, res, input.data.kind);
    if (!owner) return;
    if (owner.type === "customer" && input.data.kind !== "avatar") return res.status(403).json({ error: "type_not_allowed" });
    if (owner.type === "staff" && input.data.kind === "avatar") return res.status(400).json({ error: "invalid_upload" });
    // Os ficheiros antigos mantêm o id, para os endereços continuarem iguais.
    let id: string | undefined;
    if (owner.type === "import") {
      id = z.string().uuid().parse(req.body.id);
      if (!(await storage.isReferencedUpload(id))) return res.status(404).json({ error: "not_referenced" });
    }
    res.status(201).json(await startUpload(input.data.kind, input.data.size, owner, id));
  }));

  app.put("/api/media/uploads/:id/parts/:n", raw, safe(async (req, res) => {
    const owner = await whoUploads(req, res);
    if (!owner) return;
    if (!Buffer.isBuffer(req.body)) return res.status(400).json({ error: "invalid_part" });
    await putPart(req.params.id, Number(req.params.n), req.body, req.get("x-part-sha256"), owner);
    res.status(204).end();
  }));

  app.post("/api/media/uploads/:id/complete", safe(async (req, res) => {
    const owner = await whoUploads(req, res);
    if (!owner) return;
    res.json(await completeUpload(req.params.id, owner));
  }));

  // Limites para o browser avisar antes de enviar.
  app.get("/api/media/limits", (_req, res) => {
    res.json(Object.fromEntries(Object.entries(LIMITS).map(([k, v]) => [k, { max: v.max, types: v.types }])));
  });

  // As páginas antigas ainda chamam isto depois de enviar: devolve o caminho tal como está.
  app.post("/api/objects/normalize-path", requireAuth, (req, res) => {
    const path = String(req.body.uploadURL ?? "");
    if (!idFromPath(path)) return res.status(400).json({ error: "invalid_path" });
    res.json({ objectPath: path });
  });
  app.post("/api/customer/normalize-path", (req, res) => {
    if (!req.session.customerUserId) return res.status(401).json({ error: "login_required" });
    const path = String(req.body.uploadURL ?? "");
    if (!idFromPath(path)) return res.status(400).json({ error: "invalid_path" });
    res.json({ objectPath: path });
  });
}

export type { User };
