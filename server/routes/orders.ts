import type { Express, NextFunction, Request, Response } from "express";
import type Stripe from "stripe";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { shippingRates, type Order } from "@shared/schema";
import { isActiveAdmin, requireAdmin, requireAuth } from "../auth";
import { db } from "../db";
import { applyStripeEvent, changeStatus, checkout, checkoutSchema, isStoreOpen, priceCart, publicOrder, quoteSchema, ShopError, stripePublicKey } from "../shop";
import { storage } from "../storage";
import { getStripe } from "../stripe";

type Handler = (req: Request, res: Response) => Promise<unknown>;

const safe = (handler: Handler) => (req: Request, res: Response, next: NextFunction) =>
  handler(req, res).catch((error) => {
    if (error instanceof ShopError) {
      return res.status(error.status).json({ error: error.code, productId: error.productId });
    }
    next(error);
  });

async function visibleOrder(req: Request): Promise<Order | undefined> {
  const order = await storage.getOrderById(req.params.id);
  if (!order) return undefined;
  const mine = !!req.session.customerUserId && order.userId === req.session.customerUserId;
  return mine || (await isActiveAdmin(req)) ? order : undefined;
}

const ratesSchema = z.array(z.object({
  country: z.string().regex(/^[A-Z]{2}$/),
  amount: z.number().int().min(0).max(100000),
})).max(250).refine((r) => new Set(r.map((x) => x.country)).size === r.length, "Duplicate country");

export function registerOrdersRoutes(app: Express) {
  const listRates = () => db.select().from(shippingRates).orderBy(asc(shippingRates.country));

  app.get("/api/shop/config", safe(async (_req, res) => {
    const open = isStoreOpen();
    res.json({ open, shippingRates: await listRates(), ...(open ? { stripeKey: stripePublicKey() } : {}) });
  }));

  // Preços de agora, para o cliente ver mudanças antes de pagar.
  app.post("/api/checkout/quote", safe(async (req, res) => {
    const input = quoteSchema.safeParse(req.body);
    if (!input.success) return res.status(400).json({ error: "invalid_cart" });
    const cart = await priceCart(db, input.data.items, input.data.country);
    res.json({
      ...cart,
      lines: cart.lines.map((l) => ({ productId: l.product.id, quantity: l.quantity, price: l.product.price, total: l.total })),
    });
  }));

  app.post("/api/checkout", safe(async (req, res) => {
    if (!req.session.customerUserId) return res.status(401).json({ error: "login_required" });
    const input = checkoutSchema.safeParse(req.body);
    if (!input.success) return res.status(400).json({ error: "invalid_checkout", fields: input.error.flatten().fieldErrors });
    res.status(201).json(await checkout(req.session.customerUserId, input.data));
  }));

  // Responde mesmo com a loja fechada: pode haver pagamentos a meio.
  app.post("/api/stripe-webhook", safe(async (req, res) => {
    const signature = req.headers["stripe-signature"];
    if (!signature || !process.env.STRIPE_WEBHOOK_SECRET || !process.env.STRIPE_SECRET_KEY) {
      return res.status(400).json({ error: "Missing signature or configuration" });
    }
    let event: Stripe.Event;
    try {
      event = getStripe().webhooks.constructEvent(req.body, signature, process.env.STRIPE_WEBHOOK_SECRET);
    } catch {
      return res.status(400).json({ error: "Invalid signature" });
    }
    await applyStripeEvent(event);
    res.json({ received: true });
  }));

  app.get("/api/orders/:id", safe(async (req, res) => {
    const order = await visibleOrder(req);
    if (!order) return res.status(404).json({ error: "Order not found" });
    res.json(publicOrder(order));
  }));

  app.get("/api/orders/:id/items", safe(async (req, res) => {
    const order = await visibleOrder(req);
    if (!order) return res.status(404).json({ error: "Order not found" });
    res.json(await storage.getOrderItemsByOrderId(order.id));
  }));

  app.get("/api/admin/orders", requireAuth, requireAdmin, safe(async (_req, res) => {
    const all = await storage.getAllOrders();
    res.json(all.map(({ checkoutKey, requestHash, ...order }) => order));
  }));

  app.get("/api/admin/orders/:id/items", requireAuth, requireAdmin, safe(async (req, res) => {
    res.json(await storage.getOrderItemsByOrderId(req.params.id));
  }));

  app.patch("/api/admin/orders/:id/status", requireAuth, requireAdmin, safe(async (req, res) => {
    const order = await changeStatus(req.params.id, String(req.body.status));
    if (!order) return res.status(404).json({ error: "Order not found" });
    res.json(order);
  }));

  app.patch("/api/admin/orders/:id/notes", requireAuth, requireAdmin, safe(async (req, res) => {
    const notes = z.string().max(5000).safeParse(req.body.notes);
    if (!notes.success) return res.status(400).json({ error: "Invalid notes" });
    const order = await storage.updateOrder(req.params.id, { notes: notes.data });
    if (!order) return res.status(404).json({ error: "Order not found" });
    res.json(order);
  }));

  app.put("/api/admin/shipping-rates", requireAuth, requireAdmin, safe(async (req, res) => {
    const rates = ratesSchema.safeParse(req.body);
    if (!rates.success) return res.status(400).json({ error: "Invalid shipping rates" });
    await db.transaction(async (tx) => {
      await tx.delete(shippingRates);
      if (rates.data.length) await tx.insert(shippingRates).values(rates.data);
    });
    res.json(await listRates());
  }));
}
