import type { Express } from "express";
import { type Product, insertProductSchema, updateProductSchema } from "@shared/schema";
import { isActiveAdmin, requireAuth, requireAdmin } from "../auth";
import { assertUsable, MediaError } from "../media";
import { isSellable } from "../shop";
import { storage } from "../storage";

export function registerCatalogRoutes(app: Express) {
  // E-COMMERCE ROUTES
  // Categories
  app.get("/api/categories", async (_req, res) => {
    try {
      const categories = await storage.getAllCategories();
      res.json(categories);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch categories" });
    }
  });

  app.get("/api/categories/:slug", async (req, res) => {
    try {
      const category = await storage.getCategoryBySlug(req.params.slug);
      if (!category) {
        return res.status(404).json({ error: "Category not found" });
      }
      res.json(category);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch category" });
    }
  });

  // Products
  const stripPrivateProductFields = ({ digitalFileUrl, downloadUrl, ...product }: Product) => ({
    ...product,
    available: isSellable({ ...product, digitalFileUrl, downloadUrl }),
  });

  app.get("/api/products", async (req, res) => {
    try {
      const { categoryId, active, featured } = req.query;
      
      let products;
      if (categoryId) {
        products = await storage.getProductsByCategory(categoryId as string);
      } else if (active === 'true') {
        products = await storage.getActiveProducts();
      } else if (featured === 'true') {
        products = await storage.getFeaturedProducts();
      } else {
        products = await storage.getAllProducts();
      }
      
      const isAdmin = await isActiveAdmin(req);
      res.json(isAdmin ? products.map((p) => ({ ...p, available: isSellable(p) })) : products.filter((p) => p.isActive === 1).map(stripPrivateProductFields));
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch products" });
    }
  });

  app.get("/api/products/:id", async (req, res) => {
    try {
      const product = await storage.getProductById(req.params.id);
      const isAdmin = await isActiveAdmin(req);
      if (!product || (!isAdmin && product.isActive !== 1)) {
        return res.status(404).json({ error: "Product not found" });
      }
      res.json(isAdmin ? { ...product, available: isSellable(product) } : stripPrivateProductFields(product));
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch product" });
    }
  });

  app.post("/api/products", requireAuth, requireAdmin, async (req, res) => {
    try {
      const validated = insertProductSchema.parse(req.body);
      if (validated.digitalFileUrl) await assertUsable(validated.digitalFileUrl, { type: "staff", id: null }, ["digital"]);
      const product = await storage.createProduct(validated);
      res.status(201).json(product);
    } catch (error: any) {
      if (error instanceof MediaError) {
        return res.status(400).json({ error: "Invalid digital file" });
      }
      if (error.name === 'ZodError') {
        return res.status(400).json({ error: "Invalid product data", details: error.errors });
      }
      res.status(400).json({ error: "Invalid product data" });
    }
  });

  app.patch("/api/products/:id", requireAuth, requireAdmin, async (req, res) => {
    try {
      const validated = updateProductSchema.parse(req.body);
      const current = await storage.getProductById(req.params.id);
      if (validated.digitalFileUrl && validated.digitalFileUrl !== current?.digitalFileUrl) await assertUsable(validated.digitalFileUrl, { type: "staff", id: null }, ["digital"]);
      const product = await storage.updateProduct(req.params.id, validated);
      if (!product) {
        return res.status(404).json({ error: "Product not found" });
      }
      res.json(product);
    } catch (error: any) {
      if (error instanceof MediaError) {
        return res.status(400).json({ error: "Invalid digital file" });
      }
      if (error.name === 'ZodError') {
        return res.status(400).json({ error: "Invalid product data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update product" });
    }
  });

  app.delete("/api/products/:id", requireAuth, requireAdmin, async (req, res) => {
    try {
      const deleted = await storage.deleteProduct(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Product not found" });
      }
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete product" });
    }
  });
}
