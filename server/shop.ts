import { createHash, randomUUID } from "node:crypto";
import { and, asc, eq, inArray, lte, sql } from "drizzle-orm";
import type Stripe from "stripe";
import { z } from "zod";
import { orderItems, orders, products, shippingRates, stripeEvents, type Order, type Product } from "@shared/schema";
import { db } from "./db";
import { getStripe } from "./stripe";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export const MAX_QUANTITY = 20;
const RESERVE_MS = 30 * 60 * 1000;
const inFuture = (ms: number) => new Date(Date.now() + ms);

export class ShopError extends Error {
  constructor(public status: number, public code: string, public productId?: string) {
    super(code);
  }
}

// Modo de uma chave do Stripe: "test", "live" ou null se não for uma chave conhecida.
const keyMode = (key: string, kinds: string) => new RegExp(`^(${kinds})_(test|live)_`).exec(key)?.[2] ?? null;

// Chave pública para o browser, lida no servidor: assim uma publicação nunca leva a chave de outro modo.
// Só existe quando é do mesmo modo que a chave secreta.
export function stripePublicKey(): string | null {
  const pub = process.env.STRIPE_PUBLIC_KEY ?? "";
  const mode = keyMode(pub, "pk");
  return mode && mode === keyMode(process.env.STRIPE_SECRET_KEY ?? "", "sk|rk[a-z]*") ? pub : null;
}

// A compra só abre quando o responsável a ativa e o Stripe está completo.
export function isStoreOpen(): boolean {
  const key = process.env.STRIPE_SECRET_KEY ?? "";
  if (process.env.STORE_ENABLED !== "true" || !key || !process.env.STRIPE_WEBHOOK_SECRET) return false;
  if (!stripePublicKey()) return false;
  // Os textos legais têm de estar aprovados pelo responsável.
  if (process.env.LEGAL_APPROVED !== "true") return false;
  // Dinheiro real só no site verdadeiro, nunca numa página de teste.
  return process.env.APP_ENV === "production" || keyMode(key, "sk|rk[a-z]*") === "test";
}

// Um produto digital só se vende com ficheiro próprio guardado no site.
export function isSellable(p: Product): boolean {
  if (p.isActive !== 1) return false;
  if (p.type === "digital") return /^\/objects\/uploads\/[0-9a-f-]{36}$/.test(p.digitalFileUrl ?? "");
  return p.stock > 0;
}

const itemsSchema = z.array(z.object({
  productId: z.string().min(1).max(64),
  quantity: z.number().int().min(1).max(MAX_QUANTITY),
})).min(1).max(50);

export const quoteSchema = z.object({ items: itemsSchema, country: z.string().regex(/^[A-Z]{2}$/).optional() });

export const checkoutSchema = z.object({
  checkoutKey: z.string().uuid(),
  items: itemsSchema,
  expectedTotal: z.number().int().positive(),
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().email().max(254),
  phone: z.string().trim().max(40).optional(),
  address: z.object({
    street: z.string().trim().min(3).max(200),
    city: z.string().trim().min(2).max(100),
    postalCode: z.string().trim().min(3).max(20),
    country: z.string().regex(/^[A-Z]{2}$/),
  }).optional(),
});
type CheckoutInput = z.infer<typeof checkoutSchema>;

function mergeItems(items: z.infer<typeof itemsSchema>): Map<string, number> {
  const merged = new Map<string, number>();
  for (const { productId, quantity } of items) merged.set(productId, (merged.get(productId) ?? 0) + quantity);
  for (const [id, quantity] of Array.from(merged)) {
    if (quantity > MAX_QUANTITY) throw new ShopError(400, "quantity_limit", id);
  }
  return merged;
}

// O único sítio onde se calculam preços. Tudo em cêntimos inteiros.
export async function priceCart(tx: Tx | typeof db, items: z.infer<typeof itemsSchema>, country?: string, lock = false) {
  const merged = mergeItems(items);
  const query = tx.select().from(products).where(inArray(products.id, Array.from(merged.keys()))).orderBy(asc(products.id));
  const found = lock ? await query.for("update") : await query;
  const byId = new Map(found.map((p) => [p.id, p]));
  const lines = Array.from(merged).map(([productId, quantity]) => {
    const product = byId.get(productId);
    if (!product || !isSellable(product)) throw new ShopError(409, "unavailable", productId);
    if (product.type !== "digital" && product.stock < quantity) throw new ShopError(409, "out_of_stock", productId);
    return { product, quantity, total: product.price * quantity };
  });
  const subtotal = lines.reduce((sum, l) => sum + l.total, 0);
  const needsShipping = lines.some((l) => l.product.type !== "digital");
  let shipping: number | null = needsShipping ? null : 0;
  if (needsShipping && country) {
    const [rate] = await tx.select().from(shippingRates).where(eq(shippingRates.country, country));
    if (!rate) throw new ShopError(409, "no_shipping");
    shipping = rate.amount;
  }
  return { lines, subtotal, needsShipping, shipping, total: shipping === null ? null : subtotal + shipping };
}

export async function checkout(userId: string, input: CheckoutInput) {
  if (!isStoreOpen()) throw new ShopError(503, "store_closed");
  const { checkoutKey, ...rest } = input;
  const requestHash = createHash("sha256").update(JSON.stringify([userId, rest])).digest("hex");

  const order = await db.transaction(async (tx) => {
    // Dois cliques com a mesma chave esperam um pelo outro.
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${checkoutKey}))`);
    const [existing] = await tx.select().from(orders).where(eq(orders.checkoutKey, checkoutKey));
    if (existing) {
      if (existing.userId !== userId || existing.requestHash !== requestHash) throw new ShopError(409, "checkout_changed");
      if (existing.status === "cancelled") throw new ShopError(409, "checkout_expired");
      return existing;
    }
    const cart = await priceCart(tx, input.items, input.address?.country, true);
    if (cart.needsShipping && !input.address) throw new ShopError(400, "address_required");
    if (cart.total === null || cart.total !== input.expectedTotal) throw new ShopError(409, "price_changed");
    for (const line of cart.lines) {
      if (line.product.type === "digital") continue;
      await tx.update(products).set({ stock: sql`${products.stock} - ${line.quantity}` }).where(eq(products.id, line.product.id));
    }
    const [created] = await tx.insert(orders).values({
      orderNumber: `ORD-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${randomUUID().slice(0, 8).toUpperCase()}`,
      userId,
      customerName: input.name,
      customerEmail: input.email,
      customerPhone: input.phone || null,
      shippingAddress: cart.needsShipping ? JSON.stringify(input.address) : null,
      shippingAmount: cart.shipping!,
      totalAmount: cart.total,
      paymentMethod: "stripe",
      checkoutKey,
      requestHash,
      stockReserved: cart.needsShipping ? 1 : 0,
      reservedUntil: inFuture(RESERVE_MS),
    }).returning();
    await tx.insert(orderItems).values(cart.lines.map((l) => ({
      orderId: created.id, productId: l.product.id, productName: l.product.name, quantity: l.quantity, price: l.product.price,
    })));
    return created;
  });

  const stripe = getStripe();
  // A chave repetida faz o Stripe devolver o mesmo pagamento.
  const intent = order.paymentIntentId
    ? await stripe.paymentIntents.retrieve(order.paymentIntentId)
    : await stripe.paymentIntents.create({
        amount: order.totalAmount,
        currency: "eur",
        automatic_payment_methods: { enabled: true },
        metadata: { orderId: order.id, orderNumber: order.orderNumber },
      }, { idempotencyKey: `order-${order.id}` });
  if (!order.paymentIntentId) {
    await db.update(orders).set({ paymentIntentId: intent.id }).where(eq(orders.id, order.id));
  }
  return { orderId: order.id, orderNumber: order.orderNumber, total: order.totalAmount, clientSecret: intent.client_secret };
}

async function lockOrder(tx: Tx, id: string): Promise<Order | undefined> {
  const [order] = await tx.select().from(orders).where(eq(orders.id, id)).for("update");
  return order;
}

async function moveStock(tx: Tx, orderId: string, direction: 1 | -1) {
  const items = await tx.select({ productId: orderItems.productId, quantity: orderItems.quantity, type: products.type })
    .from(orderItems).innerJoin(products, eq(products.id, orderItems.productId))
    .where(eq(orderItems.orderId, orderId)).orderBy(asc(orderItems.productId));
  for (const i of items) {
    if (i.type === "digital") continue;
    const changed = await tx.update(products).set({ stock: sql`${products.stock} + ${direction * i.quantity}` })
      .where(and(eq(products.id, i.productId), sql`${products.stock} + ${direction * i.quantity} >= 0`)).returning({ id: products.id });
    if (changed.length === 0) throw new ShopError(409, "out_of_stock", i.productId);
  }
}

async function cancelOrder(tx: Tx, order: Order) {
  if (order.status !== "pending") return;
  if (order.stockReserved) await moveStock(tx, order.id, 1);
  await tx.update(orders).set({ status: "cancelled", stockReserved: 0, reservedUntil: null, updatedAt: new Date() }).where(eq(orders.id, order.id));
}

async function flag(tx: Tx, id: string) {
  await tx.update(orders).set({ needsReview: 1, updatedAt: new Date() }).where(eq(orders.id, id));
}

async function markPaid(tx: Tx, order: Order, intent: Stripe.PaymentIntent) {
  const matches = (!order.paymentIntentId || order.paymentIntentId === intent.id)
    && intent.amount_received === order.totalAmount && intent.currency === "eur";
  if (!matches) return flag(tx, order.id);
  if (order.status === "cancelled") {
    // Pagamento tardio: só conta se ainda houver stock. Senão, a equipa decide.
    try {
      await tx.transaction((inner) => moveStock(inner, order.id, -1));
    } catch (error) {
      if (error instanceof ShopError) return flag(tx, order.id);
      throw error;
    }
  } else if (order.status !== "pending") {
    return;
  }
  await tx.update(orders).set({
    status: "paid", paymentIntentId: intent.id, stockReserved: 0, reservedUntil: null, updatedAt: new Date(),
  }).where(eq(orders.id, order.id));
}

const multibancoExpiry = (intent: Stripe.PaymentIntent): Date | null => {
  const seconds = intent.next_action?.multibanco_display_details?.expires_at;
  return seconds ? new Date(seconds * 1000) : null;
};

async function extend(tx: Tx, order: Order, until: Date) {
  if (order.status !== "pending") return;
  await tx.update(orders).set({ reservedUntil: until }).where(eq(orders.id, order.id));
}

// Aplica um aviso já confirmado pela assinatura do Stripe.
export async function applyStripeEvent(event: Stripe.Event) {
  await db.transaction(async (tx) => {
    const fresh = await tx.insert(stripeEvents).values({ id: event.id, type: event.type }).onConflictDoNothing().returning();
    if (fresh.length === 0 || !event.type.startsWith("payment_intent.")) return;
    const intent = event.data.object as Stripe.PaymentIntent;
    if (!intent.metadata?.orderId) return;
    const order = await lockOrder(tx, intent.metadata.orderId);
    if (!order) return;
    if (order.paymentIntentId && order.paymentIntentId !== intent.id) {
      if (event.type === "payment_intent.succeeded") await flag(tx, order.id);
      return;
    }
    switch (event.type) {
      case "payment_intent.succeeded":
        return markPaid(tx, order, intent);
      case "payment_intent.canceled":
        return cancelOrder(tx, order);
      case "payment_intent.processing":
        return extend(tx, order, inFuture(24 * 60 * 60 * 1000));
      case "payment_intent.requires_action": {
        const until = multibancoExpiry(intent);
        return until ? extend(tx, order, until) : undefined;
      }
      // payment_failed: fica pendente, o cliente pode tentar outra vez.
    }
  });
}

// Fecha uma encomenda pendente. Primeiro no Stripe, só depois devolve o stock.
export async function closePending(order: Order): Promise<"cancelled" | "kept"> {
  let intent: Stripe.PaymentIntent | undefined;
  if (order.paymentIntentId) {
    const stripe = getStripe();
    intent = await stripe.paymentIntents.retrieve(order.paymentIntentId);
    const current = intent;
    const until = multibancoExpiry(current);
    if (current.status === "processing" || (until && until > new Date())) {
      const keepUntil = until && until > new Date() ? until : inFuture(24 * 60 * 60 * 1000);
      await db.transaction(async (tx) => {
        const locked = await lockOrder(tx, order.id);
        if (locked) await extend(tx, locked, keepUntil);
      });
      return "kept";
    }
    if (!["succeeded", "canceled"].includes(current.status)) intent = await stripe.paymentIntents.cancel(current.id);
  }
  return db.transaction(async (tx) => {
    const locked = await lockOrder(tx, order.id);
    if (!locked || locked.status !== "pending") return "kept";
    // O pagamento foi criado entretanto: fica para a próxima volta.
    if (locked.paymentIntentId !== order.paymentIntentId) return "kept";
    if (intent?.status === "succeeded") {
      await markPaid(tx, locked, intent);
      return "kept";
    }
    await cancelOrder(tx, locked);
    return "cancelled";
  });
}

export async function releaseExpiredOrders() {
  const expired = await db.select().from(orders)
    .where(and(eq(orders.status, "pending"), lte(orders.reservedUntil, new Date()))).orderBy(asc(orders.reservedUntil)).limit(50);
  const result = { cancelled: 0, kept: 0, failed: 0 };
  for (const order of expired) {
    try {
      result[await closePending(order)]++;
    } catch {
      console.error(`Order ${order.orderNumber}: could not close, will retry`);
      result.failed++;
    }
  }
  return result;
}

// "paid" não está aqui: só o Stripe confirma pagamentos.
const TRANSITIONS: Record<string, string[]> = {
  pending: ["cancelled"],
  paid: ["processing", "shipped", "completed", "cancelled"],
  processing: ["shipped", "completed", "cancelled"],
  shipped: ["completed"],
};

export async function changeStatus(id: string, status: string): Promise<Order | undefined> {
  const [order] = await db.select().from(orders).where(eq(orders.id, id));
  if (!order) return undefined;
  if (!TRANSITIONS[order.status]?.includes(status)) throw new ShopError(409, "invalid_status");
  if (order.status === "pending") {
    if ((await closePending(order)) !== "cancelled") throw new ShopError(409, "payment_in_progress");
    const [closed] = await db.select().from(orders).where(eq(orders.id, id));
    return closed;
  }
  const [updated] = await db.update(orders).set({ status, updatedAt: new Date() })
    .where(and(eq(orders.id, id), eq(orders.status, order.status))).returning();
  if (!updated) throw new ShopError(409, "invalid_status");
  return updated;
}

// O que o cliente pode ver da sua encomenda: sem notas internas.
export const publicOrder = (o: Order) => ({
  id: o.id, orderNumber: o.orderNumber, customerName: o.customerName, customerEmail: o.customerEmail,
  customerPhone: o.customerPhone, shippingAddress: o.shippingAddress, shippingAmount: o.shippingAmount,
  totalAmount: o.totalAmount, status: o.status, createdAt: o.createdAt,
});
