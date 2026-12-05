import type { Express, Request, Response, NextFunction } from "express";
import bcrypt from "bcryptjs";
import { limitLogin } from "./security";
import type { User } from "@shared/schema";
import { storage } from "./storage";

declare module 'express-session' {
  interface SessionData {
    userId?: string;
    username?: string;
    role?: string;
    customerUserId?: string;
  }
}

export function registerAuthRoutes(app: Express) {
  app.post("/api/auth/login", limitLogin, async (req, res) => {
    try {
      const { username, password } = req.body;

      if (typeof username !== "string" || typeof password !== "string" || !username || !password) {
        return res.status(400).json({ error: "Username and password required" });
      }

      const user = await storage.getUserByUsername(username);
      if (!user || user.isActive !== 1) {
        return res.status(401).json({ error: "Invalid credentials" });
      }

      const validPassword = await bcrypt.compare(password, user.password);
      if (!validPassword) {
        return res.status(401).json({ error: "Invalid credentials" });
      }

      await res.locals.loginSucceeded();

      // Regenerate session to prevent fixation attacks
      req.session.regenerate((err) => {
        if (err) {
          return res.status(500).json({ error: "Session creation failed" });
        }

        req.session.userId = user.id;
        req.session.username = user.username;
        req.session.role = user.role;

        req.session.save((saveError) => {
          if (saveError) {
            console.error("Error saving login session:", saveError);
            return res.status(500).json({ error: "Session creation failed" });
          }

          res.json({
            id: user.id,
            username: user.username,
            role: user.role,
          });
        });
      });
    } catch (error) {
      res.status(500).json({ error: "Login failed" });
    }
  });

  app.post("/api/auth/logout", endSession);

  app.get("/api/auth/me", requireAuth, (_req, res) => {
    const { id, username, role } = res.locals.user as User;
    res.json({ id, username, role });
  });
}

// Apaga a sessão no servidor: o cookie antigo deixa de servir.
export function endSession(req: Request, res: Response) {
  req.session.destroy((err) => {
    if (err) return res.status(500).json({ error: "Logout failed" });
    res.clearCookie("connect.sid");
    res.json({ success: true });
  });
}

// A conta é lida na base em cada pedido: desativar tem efeito imediato.
export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const user = req.session.userId ? await storage.getUser(req.session.userId) : undefined;
    if (!user || user.isActive !== 1) return res.status(401).json({ error: "Authentication required" });
    res.locals.user = user;
    next();
  } catch (error) {
    next(error);
  }
}

export async function isActiveAdmin(req: Request): Promise<boolean> {
  const user = req.session.userId ? await storage.getUser(req.session.userId) : undefined;
  return user?.isActive === 1 && user.role === "admin";
}

// Usar sempre depois de requireAuth.
export function requireAdmin(_req: Request, res: Response, next: NextFunction) {
  if ((res.locals.user as User | undefined)?.role !== "admin") {
    return res.status(403).json({ error: "Admin access required" });
  }
  next();
}
