import type { Express } from "express";
import { insertNewsSchema, insertEventSchema, insertGallerySchema, updateGallerySchema, insertBiographySchema, insertSpotifySettingsSchema, updateNewsSchema, updateEventSchema, insertBandMemberSchema, updateBandMemberSchema } from "@shared/schema";
import { requireAuth } from "../auth";
import { storage } from "../storage";
import { fallbackLangCopy, SHARE_LANGS, type ShareCopy } from "@shared/share";
import type { News } from "@shared/schema";

// A API pública devolve sempre textos de partilha para os 5 idiomas: os guardados ou os de recurso.
export function withShareCopy(n: News) {
  const shareCopy = Object.fromEntries(SHARE_LANGS.map((l) => [l, n.shareCopy?.[l] ?? fallbackLangCopy(n, l)])) as Required<ShareCopy>;
  return { ...n, shareCopy };
}

// A foto de partilha tem de ser uma das fotos da notícia.
const shareImageOk = (shareImage: string | null | undefined, images: string[]) => !shareImage || images.includes(shareImage);

export function registerContentRoutes(app: Express) {
  // NEWS ROUTES
  app.get("/api/news", async (_req, res) => {
    try {
      const news = await storage.getAllNews();
      res.json(news.map(withShareCopy));
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch news" });
    }
  });

  app.get("/api/news/:id", async (req, res) => {
    try {
      const news = await storage.getNewsById(req.params.id);
      if (!news) {
        return res.status(404).json({ error: "News not found" });
      }
      res.json(withShareCopy(news));
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch news" });
    }
  });

  app.post("/api/news", requireAuth, async (req, res) => {
    try {
      const validated = insertNewsSchema.parse(req.body);
      if (!shareImageOk(validated.shareImage, validated.images ?? [])) return res.status(400).json({ error: "share_image_not_in_images" });
      const news = await storage.createNews(validated);
      res.status(201).json(news);
    } catch (error) {
      res.status(400).json({ error: "Invalid news data" });
    }
  });

  app.patch("/api/news/:id", requireAuth, async (req, res) => {
    try {
      const validated = updateNewsSchema.parse(req.body);
      const current = await storage.getNewsById(req.params.id);
      if (!current) return res.status(404).json({ error: "News not found" });
      const images = validated.images ?? current.images;
      if (validated.shareImage !== undefined) {
        if (!shareImageOk(validated.shareImage, images)) return res.status(400).json({ error: "share_image_not_in_images" });
      } else if (current.shareImage && !images.includes(current.shareImage)) {
        // A foto escolhida saiu da notícia: volta-se à regra normal (primeira foto).
        validated.shareImage = null;
      }
      const news = await storage.updateNews(req.params.id, validated);
      if (!news) {
        return res.status(404).json({ error: "News not found" });
      }
      res.json(news);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({ error: "Invalid news data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update news" });
    }
  });

  app.delete("/api/news/:id", requireAuth, async (req, res) => {
    try {
      const deleted = await storage.deleteNews(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "News not found" });
      }
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete news" });
    }
  });

  // EVENTS ROUTES
  app.get("/api/events", async (_req, res) => {
    try {
      const events = await storage.getAllEvents();
      res.json(events);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch events" });
    }
  });

  app.get("/api/events/:id", async (req, res) => {
    try {
      const event = await storage.getEventById(req.params.id);
      if (!event) {
        return res.status(404).json({ error: "Event not found" });
      }
      res.json(event);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch event" });
    }
  });

  app.post("/api/events", requireAuth, async (req, res) => {
    try {
      const validated = insertEventSchema.parse(req.body);
      const event = await storage.createEvent(validated);
      res.status(201).json(event);
    } catch (error) {
      res.status(400).json({ error: "Invalid event data" });
    }
  });

  app.patch("/api/events/:id", requireAuth, async (req, res) => {
    try {
      const validated = updateEventSchema.parse(req.body);
      const event = await storage.updateEvent(req.params.id, validated);
      if (!event) {
        return res.status(404).json({ error: "Event not found" });
      }
      res.json(event);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        return res.status(400).json({ error: "Invalid event data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update event" });
    }
  });

  app.delete("/api/events/:id", requireAuth, async (req, res) => {
    try {
      const deleted = await storage.deleteEvent(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Event not found" });
      }
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete event" });
    }
  });

  // GALLERY ROUTES
  app.get("/api/gallery", async (_req, res) => {
    try {
      const gallery = await storage.getAllGallery();
      res.json(gallery);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch gallery" });
    }
  });

  app.get("/api/gallery/:id", async (req, res) => {
    try {
      const item = await storage.getGalleryById(req.params.id);
      if (!item) {
        return res.status(404).json({ error: "Gallery item not found" });
      }
      res.json(item);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch gallery item" });
    }
  });

  app.post("/api/gallery", requireAuth, async (req, res) => {
    try {
      const validated = insertGallerySchema.parse(req.body);
      const item = await storage.createGalleryItem(validated);
      res.status(201).json(item);
    } catch (error) {
      res.status(400).json({ error: "Invalid gallery data" });
    }
  });

  app.patch("/api/gallery/:id", requireAuth, async (req, res) => {
    try {
      const validated = updateGallerySchema.parse(req.body);
      const updated = await storage.updateGalleryItem(req.params.id, validated);
      if (!updated) {
        return res.status(404).json({ error: "Gallery item not found" });
      }
      res.json(updated);
    } catch (error) {
      res.status(400).json({ error: "Invalid gallery data" });
    }
  });

  app.delete("/api/gallery/:id", requireAuth, async (req, res) => {
    try {
      const deleted = await storage.deleteGalleryItem(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Gallery item not found" });
      }
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete gallery item" });
    }
  });

  // BIOGRAPHY ROUTES
  app.get("/api/biography", async (_req, res) => {
    try {
      const biography = await storage.getBiography();
      if (!biography) {
        return res.status(404).json({ error: "Biography not found" });
      }
      res.json(biography);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch biography" });
    }
  });

  app.put("/api/biography", requireAuth, async (req, res) => {
    try {
      const validated = insertBiographySchema.parse(req.body);
      const biography = await storage.updateBiography(validated);
      res.json(biography);
    } catch (error) {
      res.status(400).json({ error: "Invalid biography data" });
    }
  });

  // BAND MEMBERS ROUTES
  app.get("/api/band-members", async (_req, res) => {
    try {
      const members = await storage.getAllBandMembers();
      res.json(members);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch band members" });
    }
  });

  app.get("/api/band-members/:id", async (req, res) => {
    try {
      const member = await storage.getBandMemberById(req.params.id);
      if (!member) {
        return res.status(404).json({ error: "Band member not found" });
      }
      res.json(member);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch band member" });
    }
  });

  app.post("/api/band-members", requireAuth, async (req, res) => {
    try {
      const validated = insertBandMemberSchema.parse(req.body);
      const member = await storage.createBandMember(validated);
      res.status(201).json(member);
    } catch (error) {
      console.error("Band member creation error:", error);
      res.status(400).json({ error: "Invalid band member data" });
    }
  });

  app.patch("/api/band-members/:id", requireAuth, async (req, res) => {
    try {
      const validated = updateBandMemberSchema.parse(req.body);
      const member = await storage.updateBandMember(req.params.id, validated);
      if (!member) {
        return res.status(404).json({ error: "Band member not found" });
      }
      res.json(member);
    } catch (error) {
      res.status(400).json({ error: "Invalid band member data" });
    }
  });

  app.delete("/api/band-members/:id", requireAuth, async (req, res) => {
    try {
      const deleted = await storage.deleteBandMember(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Band member not found" });
      }
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete band member" });
    }
  });

  // SPOTIFY SETTINGS ROUTES
  app.get("/api/spotify-settings", async (_req, res) => {
    try {
      const settings = await storage.getSpotifySettings();
      res.json(settings || null);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch Spotify settings" });
    }
  });

  app.put("/api/spotify-settings", requireAuth, async (req, res) => {
    try {
      const validated = insertSpotifySettingsSchema.parse(req.body);
      const settings = await storage.updateSpotifySettings(validated);
      res.json(settings);
    } catch (error) {
      res.status(400).json({ error: "Invalid Spotify settings data" });
    }
  });
}
