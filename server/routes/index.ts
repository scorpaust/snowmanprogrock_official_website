import type { Express } from "express";
import { registerAuthRoutes } from "../auth";
import { registerMediaRoutes } from "./media";
import { registerContentRoutes } from "./content";
import { registerMessagesRoutes } from "./messages";
import { registerAdminRoutes } from "./admin";
import { registerCatalogRoutes } from "./catalog";
import { registerCustomersRoutes } from "./customers";
import { registerDownloadsRoutes } from "./downloads";
import { registerOrdersRoutes } from "./orders";
import { registerSitemapRoutes } from "./sitemap";
import { registerShareRoutes } from "./share";

export function registerRoutes(app: Express) {
  registerAuthRoutes(app);
  registerCustomersRoutes(app);
  registerMediaRoutes(app);
  registerContentRoutes(app);
  registerMessagesRoutes(app);
  registerAdminRoutes(app);
  registerCatalogRoutes(app);
  registerDownloadsRoutes(app);
  registerOrdersRoutes(app);
  registerSitemapRoutes(app);
  registerShareRoutes(app);
}
