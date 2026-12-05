import type { Express } from "express";
import bcrypt from "bcryptjs";
import { type User, insertUserSchema, updateUserSchema } from "@shared/schema";
import { requireAuth, requireAdmin } from "../auth";
import { LastAdminError, storage } from "../storage";

// Lista fechada: um campo novo na tabela nunca sai sem querer.
const publicUser = ({ id, username, email, role, isActive, createdAt }: User) =>
  ({ id, username, email, role, isActive, createdAt });

export function registerAdminRoutes(app: Express) {
  // ADMIN STATS ROUTE
  app.get("/api/admin/stats", requireAuth, async (_req, res) => {
    try {
      const [news, events, gallery, products, users, contacts, comments, allOrders] = await Promise.all([
        storage.getAllNews(),
        storage.getAllEvents(),
        storage.getAllGallery(),
        storage.getAllProducts(),
        storage.getAllUsers(),
        storage.getAllContacts(),
        storage.getAllComments(),
        storage.getAllOrders(),
      ]);

      const newContacts = contacts.filter(c => c.status === 'received').length;
      const pendingComments = comments.filter((c: any) => c.isApproved === 0).length;
      const pendingOrders = allOrders.filter(o => o.status === 'pending' || o.status === 'paid').length;

      res.json({
        news: news.length,
        events: events.length,
        gallery: gallery.length,
        products: products.length,
        contacts: newContacts,
        comments: pendingComments,
        users: users.length,
        orders: allOrders.length,
        pendingOrders,
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch stats" });
    }
  });

  // USERS MANAGEMENT ROUTES (Admin only)
  app.get("/api/admin/users", requireAuth, requireAdmin, async (_req, res) => {
    try {
      const users = await storage.getAllUsers();
      res.json(users.map(publicUser));
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch users" });
    }
  });

  app.post("/api/admin/users", requireAuth, requireAdmin, async (req, res) => {
    try {
      const validated = insertUserSchema.parse(req.body);
      const hashedPassword = await bcrypt.hash(validated.password, 10);
      const user = await storage.createUser({ ...validated, password: hashedPassword });
      res.status(201).json(publicUser(user));
    } catch (error) {
      res.status(400).json({ error: "Invalid user data" });
    }
  });

  app.patch("/api/admin/users/:id", requireAuth, requireAdmin, async (req, res) => {
    try {
      const validated = updateUserSchema.parse(req.body);
      
      if (validated.password) {
        validated.password = await bcrypt.hash(validated.password, 10);
      }
      
      if (req.session.userId === req.params.id && validated.role && validated.role !== res.locals.user.role) {
        return res.status(400).json({ error: "Cannot change your own role" });
      }
      
      const user = await storage.updateUser(req.params.id, validated);
      if (user && (validated.password || validated.isActive === 0)) {
        await storage.endUserSessions(user.id, req.sessionID);
      }
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }
      res.json(publicUser(user));
    } catch (error: any) {
      if (error instanceof LastAdminError) {
        return res.status(409).json({ error: error.message });
      }
      if (error.name === 'ZodError') {
        return res.status(400).json({ error: "Invalid user data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update user" });
    }
  });

  app.delete("/api/admin/users/:id", requireAuth, requireAdmin, async (req, res) => {
    try {
      // Prevent self-deletion
      if (req.session.userId === req.params.id) {
        return res.status(400).json({ error: "Cannot delete your own account" });
      }
      const deleted = await storage.deleteUser(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "User not found" });
      }
      res.status(204).send();
    } catch (error) {
      if (error instanceof LastAdminError) {
        return res.status(409).json({ error: error.message });
      }
      res.status(500).json({ error: "Failed to delete user" });
    }
  });
}
