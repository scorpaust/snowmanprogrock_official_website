import type { Express } from "express";
import bcrypt from "bcryptjs";
import { registerCustomerSchema, updateCustomerSchema } from "@shared/schema";
import { endSession } from "../auth";
import { limitLogin } from "../security";
import { assertUsable } from "../media";
import { publicOrder } from "../shop";
import { storage } from "../storage";

export function registerCustomersRoutes(app: Express) {
  // CUSTOMER AUTH ROUTES
  app.use(async (req, _res, next) => {
    try {
      const id = req.session.customerUserId;
      if (id) {
        const profile = await storage.getUserProfileById(id);
        if (!profile || profile.isActive === 0) req.session.customerUserId = undefined;
      }
      next();
    } catch (error) {
      next(error);
    }
  });

  // Customer Registration
  app.post("/api/customer/register", async (req, res) => {
    try {
      const parsed = registerCustomerSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid registration data", details: parsed.error.flatten().fieldErrors });
      }
      const { email, password, name } = parsed.data;

      const existingUser = await storage.getUserProfileByEmail(email);
      if (existingUser) {
        return res.status(400).json({ error: "Email already registered" });
      }
      
      const hashedPassword = await bcrypt.hash(password, 10);
      const profile = await storage.createUserProfile({
        email,
        password: hashedPassword,
        name,
        isActive: 1,
      });
      
      req.session.regenerate((err) => {
        if (err) {
          console.error("Session regenerate error:", err);
          return res.status(500).json({ error: "Failed to create session" });
        }
        req.session.customerUserId = profile.id;
        req.session.save((saveErr) => {
          if (saveErr) {
            console.error("Session save error:", saveErr);
            return res.status(500).json({ error: "Failed to save session" });
          }
          const { password: _, ...safeProfile } = profile;
          res.status(201).json(safeProfile);
        });
      });
    } catch (error: any) {
      console.error("Customer registration error:", error);
      res.status(500).json({ error: "Failed to register" });
    }
  });
  
  // Customer Login
  app.post("/api/customer/login", limitLogin, async (req, res) => {
    try {
      const { password } = req.body;
      const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";

      if (!email || typeof password !== "string" || !password) {
        return res.status(400).json({ error: "Email and password are required" });
      }
      
      const profile = await storage.getUserProfileByEmail(email);
      if (!profile) {
        return res.status(401).json({ error: "Invalid credentials" });
      }
      
      const isValid = await bcrypt.compare(password, profile.password);
      if (!isValid) {
        return res.status(401).json({ error: "Invalid credentials" });
      }
      
      if (profile.isActive === 0) {
        return res.status(401).json({ error: "Account is inactive" });
      }
      await res.locals.loginSucceeded();
      
      req.session.regenerate((err) => {
        if (err) {
          console.error("Session regenerate error:", err);
          return res.status(500).json({ error: "Failed to create session" });
        }
        req.session.customerUserId = profile.id;
        req.session.save((saveErr) => {
          if (saveErr) {
            console.error("Session save error:", saveErr);
            return res.status(500).json({ error: "Failed to save session" });
          }
          const { password: _, ...safeProfile } = profile;
          res.json(safeProfile);
        });
      });
    } catch (error) {
      console.error("Customer login error:", error);
      res.status(500).json({ error: "Failed to login" });
    }
  });
  
  // Customer Logout
  app.post("/api/customer/logout", endSession);
  
  // Get current customer
  app.get("/api/customer/me", async (req, res) => {
    try {
      if (!req.session.customerUserId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      
      const profile = await storage.getUserProfileById(req.session.customerUserId);
      if (!profile || profile.isActive === 0) {
        req.session.customerUserId = undefined;
        return res.status(401).json({ error: "Profile not found" });
      }
      
      // Calculate approved comments count dynamically
      const allComments = await storage.getAllComments();
      const approvedCommentsCount = allComments.filter(
        c => c.userProfileId === profile.id && c.isApproved === 1
      ).length;
      
      const { password: _, ...safeProfile } = profile;
      res.json({ ...safeProfile, totalComments: approvedCommentsCount });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch profile" });
    }
  });
  
  // Customer file upload - presigned URL

  // Customer normalize upload path

  // Update customer profile
  app.patch("/api/customer/profile", async (req, res) => {
    try {
      if (!req.session.customerUserId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      
      const parsed = updateCustomerSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid profile data" });
      }
      if (parsed.data.avatar) {
        try {
          await assertUsable(parsed.data.avatar, { type: "customer", id: req.session.customerUserId }, ["avatar"]);
        } catch {
          return res.status(400).json({ error: "Invalid avatar" });
        }
      }
      
      const updated = await storage.updateUserProfile(req.session.customerUserId, parsed.data as any);
      
      if (!updated) {
        return res.status(404).json({ error: "Profile not found" });
      }
      
      const { password: _, ...safeProfile } = updated;
      res.json(safeProfile);
    } catch (error) {
      res.status(500).json({ error: "Failed to update profile" });
    }
  });
  
  // Get customer orders
  app.get("/api/customer/orders", async (req, res) => {
    try {
      if (!req.session.customerUserId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      
      const orders = await storage.getOrdersByUserProfileId(req.session.customerUserId);
      res.json(orders.map(publicOrder));
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch orders" });
    }
  });
}
