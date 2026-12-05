import type { Express } from "express";
import { z } from "zod";
import { contactStatuses, insertContactSchema, updateCommentSchema } from "@shared/schema";
import { clientIp, takeHit } from "../security";
import { requireAuth, requireAdmin } from "../auth";
import { storage } from "../storage";

const commentQuery = z.object({ contentType: z.enum(["news", "product"]), contentId: z.string().min(1).max(64) });
const newComment = commentQuery.extend({ comment: z.string().trim().min(10).max(1000) });

export function registerMessagesRoutes(app: Express) {
  // CONTACTS ROUTES
  app.get("/api/contacts", requireAuth, async (_req, res) => {
    try {
      const contacts = await storage.getAllContacts();
      res.json(contacts);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch contacts" });
    }
  });

  app.get("/api/contacts/:id", requireAuth, async (req, res) => {
    try {
      const contact = await storage.getContactById(req.params.id);
      if (!contact) {
        return res.status(404).json({ error: "Contact not found" });
      }
      res.json(contact);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch contact" });
    }
  });

  app.post("/api/contacts", async (req, res, next) => {
    try {
      const parsed = insertContactSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "invalid_contact", fields: Object.keys(parsed.error.flatten().fieldErrors) });
      }
      if (!(await takeHit("contact", clientIp(req), 5, 60 * 60))) {
        return res.status(429).json({ error: "too_many" });
      }
      const contact = await storage.createContact(parsed.data);
      // Só o necessário: o número do pedido.
      res.status(201).json({ ticketId: contact.ticketId });
    } catch (error) {
      next(error);
    }
  });

  app.patch("/api/contacts/:id/status", requireAuth, async (req, res) => {
    try {
      const { status } = req.body;
      if (!contactStatuses.includes(status)) {
        return res.status(400).json({ error: "Invalid status" });
      }
      const contact = await storage.updateContactStatus(req.params.id, status);
      if (!contact) {
        return res.status(404).json({ error: "Contact not found" });
      }
      res.json(contact);
    } catch (error) {
      res.status(500).json({ error: "Failed to update contact status" });
    }
  });

  app.delete("/api/contacts/:id", requireAuth, async (req, res) => {
    try {
      await storage.deleteContact(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete contact" });
    }
  });

  // COMMENTS ROUTES
  // Público: só os aprovados do conteúdo pedido, sem identificadores de conta.
  app.get("/api/comments", async (req, res, next) => {
    try {
      const query = commentQuery.safeParse(req.query);
      if (!query.success) return res.status(400).json({ error: "contentType and contentId are required" });
      const list = await storage.getApprovedComments(query.data.contentType, query.data.contentId);
      res.json(list.map(({ id, userName, userAvatar, userTotalComments, comment, createdAt }) =>
        ({ id, userName, userAvatar, userTotalComments, comment, createdAt })));
    } catch (error) {
      next(error);
    }
  });

  app.get("/api/admin/comments", requireAuth, requireAdmin, async (_req, res, next) => {
    try {
      res.json(await storage.getAllComments());
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/comments", async (req, res) => {
    try {
      // Require customer login for comments
      if (!req.session.customerUserId) {
        return res.status(401).json({ error: "Login required to comment" });
      }
      
      // Get the authenticated user's profile
      const userProfile = await storage.getUserProfileById(req.session.customerUserId);
      if (!userProfile) {
        return res.status(401).json({ error: "User profile not found" });
      }
      
      const parsed = newComment.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "invalid_comment" });
      }
      const { contentType, contentId, comment } = parsed.data;
      const exists = contentType === "news" ? await storage.getNewsById(contentId) : await storage.getProductById(contentId);
      if (!exists) {
        return res.status(404).json({ error: "Content not found" });
      }
      if (!(await takeHit("comment", userProfile.id, 10, 60 * 60))) {
        return res.status(429).json({ error: "too_many" });
      }

      // Create comment with server-verified user data
      const created = await storage.createComment({
        userId: userProfile.id,
        userProfileId: userProfile.id,
        userName: userProfile.name,
        userAvatar: userProfile.avatar,
        userTotalComments: userProfile.totalComments || 0,
        contentType,
        contentId,
        comment,
        isApproved: 0,
      });
      
      res.status(201).json({ id: created.id, isApproved: created.isApproved });
    } catch (error: any) {
      console.error("Error creating comment:", error);
      res.status(500).json({ error: "Failed to create comment" });
    }
  });

  app.patch("/api/comments/:id", requireAuth, requireAdmin, async (req, res) => {
    try {
      // Get original comment to check if it was already approved
      const originalComment = await storage.getCommentById(req.params.id);
      if (!originalComment) {
        return res.status(404).json({ error: "Comment not found" });
      }
      
      const validated = updateCommentSchema.parse(req.body);
      const comment = await storage.updateComment(req.params.id, validated);
      if (!comment) {
        return res.status(404).json({ error: "Comment not found" });
      }
      
      // If comment was just approved (was 0, now 1), increment user's total approved comments
      if (originalComment.isApproved === 0 && validated.isApproved === 1 && comment.userProfileId) {
        await storage.incrementUserProfileComments(comment.userProfileId);
        // Update the userTotalComments in the comment to reflect the new count
        const updatedProfile = await storage.getUserProfileById(comment.userProfileId);
        if (updatedProfile) {
          await storage.updateComment(req.params.id, { 
            userTotalComments: updatedProfile.totalComments 
          });
        }
      }
      
      res.json(comment);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({ error: "Invalid comment data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update comment" });
    }
  });

  app.delete("/api/comments/:id", requireAuth, requireAdmin, async (req, res) => {
    try {
      const deleted = await storage.deleteComment(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Comment not found" });
      }
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete comment" });
    }
  });
}
