import bcrypt from "bcryptjs";
import request from "supertest";
import Stripe from "stripe";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { createTestApp } from "../helpers/app";
import { TEST_PASSWORD } from "../helpers/password";

const FILE = "/objects/uploads/8344da15-7b32-4694-9517-0c241d0870e1";
const address = { street: "Rua A, 1", city: "Lisboa", postalCode: "1000-001", country: "PT" };
const KEY = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

// Stripe a fingir: guarda os pagamentos em memória e respeita a chave repetida.
const intents = new Map<string, any>();
const byKey = new Map<string, string>();
const real = new Stripe("sk_test_x");
const fake = {
  webhooks: real.webhooks,
  paymentIntents: {
    create: vi.fn(async (data: any, opts: any) => {
      if (byKey.has(opts.idempotencyKey)) return intents.get(byKey.get(opts.idempotencyKey)!);
      const id = `pi_${intents.size + 1}`;
      const intent = { id, status: "requires_payment_method", client_secret: `${id}_segredo`, amount_received: 0, ...data };
      intents.set(id, intent);
      byKey.set(opts.idempotencyKey, id);
      return intent;
    }),
    retrieve: vi.fn(async (id: string) => intents.get(id)),
    cancel: vi.fn(async (id: string) => Object.assign(intents.get(id), { status: "canceled" })),
  },
};

let app: any, pg: PGlite, shop: typeof import("../../server/shop");
let ana: any, rui: any, chefe: any;

beforeAll(async () => {
  vi.doMock("../../server/stripe", () => ({ getStripe: () => fake }));
  ({ app, pg } = await createTestApp());
  shop = await import("../../server/shop");
  const hash = await bcrypt.hash(TEST_PASSWORD, 4);
  await pg.query("insert into users (username, email, password, role, is_active) values ('chefe','x@b.pt',$1,'admin',1)", [hash]);
  for (const n of ["ana", "rui"]) await pg.query("insert into user_profiles (id, email, password, name) values ($1,$2,$3,'Cliente')", [n, `${n}@b.pt`, hash]);
  const enter = async (path: string, body: object) => {
    const agent = request.agent(app);
    expect((await agent.post(path).send({ ...body, password: TEST_PASSWORD })).status).toBe(200);
    return agent;
  };
  ana = await enter("/api/customer/login", { email: "ana@b.pt" });
  rui = await enter("/api/customer/login", { email: "rui@b.pt" });
  chefe = await enter("/api/auth/login", { username: "chefe" });
}, 120000);
afterAll(() => pg.close());

beforeEach(async () => {
  intents.clear(); byKey.clear(); vi.clearAllMocks(); vi.unstubAllEnvs();
  vi.stubEnv("SESSION_SECRET", "segredo-de-teste");
  vi.stubEnv("STORE_ENABLED", "true");
  vi.stubEnv("LEGAL_APPROVED", "true");
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_x");
  vi.stubEnv("STRIPE_PUBLIC_KEY", "pk_test_x");
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_x");
  await pg.exec(`delete from order_items; delete from orders; delete from products; delete from categories; delete from shipping_rates; delete from stripe_events;
    insert into categories (id, name, slug) values ('c','C','c');
    insert into shipping_rates values ('PT', 400);
    insert into products (id, name, description, price, type, category_id, stock) values ('cd','CD','d',1299,'physical','c',3);
    insert into products (id, name, description, price, type, category_id, stock, digital_file_url, download_url) values
      ('mp3','MP3','d',99,'digital','c',0,'${FILE}','https://example.com/a.zip'),
      ('ep','EP','d',499,'digital','c',0,null,'https://1drv.ms/x'),
      ('demo','Demo','d',99,'digital','c',0,null,'https://example.com/test-album.zip');`);
});

const buy = (who: any, n: number, over: object = {}) => who.post("/api/checkout").send({
  checkoutKey: KEY(n), items: [{ productId: "cd", quantity: 1 }], expectedTotal: 1699, name: "Ana", email: "ana@b.pt", address, ...over,
});
const stock = async () => (await pg.query<any>("select stock from products where id='cd'")).rows[0].stock;
const order = async (id: string) => (await pg.query<any>("select * from orders where id=$1", [id])).rows[0];
const orderCount = async () => (await pg.query<any>("select count(*)::int n from orders")).rows[0].n;
let seq = 0;
const notify = (type: string, pi: any, over: object = {}, id = `evt_${++seq}`) => {
  const payload = JSON.stringify({ id, object: "event", type, data: { object: { ...pi, ...over } } });
  const sig = real.webhooks.generateTestHeaderString({ payload, secret: "whsec_x" });
  return request(app).post("/api/stripe-webhook").set("stripe-signature", sig).set("Content-Type", "application/json").send(payload);
};
const pay = (pi: any, over: object = {}, id?: string) => notify("payment_intent.succeeded", pi, { status: "succeeded", amount_received: pi.amount, ...over }, id);
const expire = () => pg.query("update orders set reserved_until = (now() at time zone 'utc') - interval '1 minute'");
const only = () => Array.from(intents.values())[0];

it("cobra 1299 + 400 = 1699 cêntimos, ligado ao cliente", async () => {
  const res = await buy(ana, 1);
  expect(res.status).toBe(201);
  expect(only().amount).toBe(1699);
  expect(await order(res.body.orderId)).toMatchObject({ total_amount: 1699, shipping_amount: 400, user_id: "ana", status: "pending" });
  expect(await stock()).toBe(2);
});

it("ignora preços inventados e recusa um total errado", async () => {
  expect((await buy(ana, 1, { items: [{ productId: "cd", quantity: 1, price: 1 }], total: 1 })).status).toBe(201);
  expect(only().amount).toBe(1699);
  expect((await buy(ana, 2, { expectedTotal: 1 })).body.error).toBe("price_changed");
  expect(await orderCount()).toBe(1);
});

it.each([-1, 0, 1.5, 21, "2", null])("recusa a quantidade %s", async (quantity) => {
  expect((await buy(ana, 1, { items: [{ productId: "cd", quantity }] })).status).toBe(400);
  expect(await orderCount()).toBe(0);
  expect(fake.paymentIntents.create).not.toHaveBeenCalled();
});

it("soma linhas repetidas antes de validar", async () => {
  const line = { productId: "cd", quantity: 2 };
  expect((await buy(ana, 1, { items: [line, line], expectedTotal: 5596 })).body.error).toBe("out_of_stock");
  const many = { productId: "mp3", quantity: 11 };
  expect((await buy(ana, 2, { items: [many, many], address: undefined, expectedTotal: 2178 })).body.error).toBe("quantity_limit");
});

it("país sem portes e falta de morada são recusados", async () => {
  expect((await buy(ana, 1, { address: { ...address, country: "JP" } })).body.error).toBe("no_shipping");
  expect((await buy(ana, 2, { address: undefined })).body.error).toBe("address_required");
  expect(await stock()).toBe(3);
});

it("só digital: sem portes e sem morada", async () => {
  const res = await buy(ana, 1, { items: [{ productId: "mp3", quantity: 1 }], address: undefined, expectedTotal: 99 });
  expect(res.status).toBe(201);
  expect(await order(res.body.orderId)).toMatchObject({ shipping_amount: 0, shipping_address: null, total_amount: 99 });
});

it.each(["ep", "demo"])("o produto digital %s sem ficheiro próprio não se vende", async (productId) => {
  expect((await buy(ana, 1, { items: [{ productId, quantity: 1 }], address: undefined, expectedTotal: 99 })).body.error).toBe("unavailable");
  expect((await request(app).get(`/api/products/${productId}`)).body).toMatchObject({ available: false });
});

it("o catálogo não mostra ligações de download", async () => {
  const text = (await request(app).get("/api/products")).text;
  expect(text).not.toMatch(/example\.com|1drv|digitalFileUrl|downloadUrl/);
});

it("um produto desativado desaparece e não se vende", async () => {
  await pg.query("update products set is_active = 0 where id='cd'");
  expect((await buy(ana, 1)).body).toEqual({ error: "unavailable", productId: "cd" });
  expect((await request(app).get("/api/products/cd")).status).toBe(404);
});

it("sem sessão pede para entrar", async () => {
  expect((await buy(request(app), 1)).status).toBe(401);
});

it("as rotas antigas de encomendas falsas não existem", async () => {
  for (const p of ["/api/orders", "/api/orders/x/items", "/api/create-payment-intent", "/api/orders/create-with-payment"]) {
    expect((await ana.post(p).send({ status: "paid", userId: "ana", totalAmount: 1 })).status).toBe(404);
  }
  expect(await orderCount()).toBe(0);
});

it("duplo clique: uma encomenda e um pagamento", async () => {
  const [a, b] = await Promise.all([buy(ana, 1), buy(ana, 1)]);
  expect(a.body).toEqual(b.body);
  expect(await orderCount()).toBe(1);
  expect(intents.size).toBe(1);
  expect(await stock()).toBe(2);
});

it("a mesma chave com outro carrinho ou outra pessoa é recusada", async () => {
  await buy(ana, 1);
  expect((await buy(ana, 1, { items: [{ productId: "cd", quantity: 2 }], expectedTotal: 2998 })).body.error).toBe("checkout_changed");
  expect((await buy(rui, 1)).body.error).toBe("checkout_changed");
});

it("se o Stripe falhar, repetir usa a mesma encomenda", async () => {
  fake.paymentIntents.create.mockRejectedValueOnce(new Error("rede"));
  expect((await buy(ana, 1)).status).toBe(500);
  expect((await buy(ana, 1)).status).toBe(201);
  expect(await orderCount()).toBe(1);
  expect(await stock()).toBe(2);
});

it("a última unidade só se vende uma vez", async () => {
  await pg.query("update products set stock = 1 where id='cd'");
  const done = await Promise.all([buy(ana, 1), buy(rui, 2)]);
  expect(done.map((r) => r.status).sort()).toEqual([201, 409]);
  expect(await stock()).toBe(0);
});

it("a base recusa stock negativo, avisos repetidos e portes repetidos", async () => {
  await expect(pg.query("update products set stock = -1")).rejects.toThrow();
  await expect(pg.query("insert into shipping_rates values ('PT', 1)")).rejects.toThrow();
  await pg.query("insert into stripe_events (id, type) values ('e','t')");
  await expect(pg.query("insert into stripe_events (id, type) values ('e','t')")).rejects.toThrow();
});

it("só fica paga com aviso assinado, e o aviso repetido não conta", async () => {
  const id = (await buy(ana, 1)).body.orderId;
  const bad = await request(app).post("/api/stripe-webhook").set("stripe-signature", "t=1,v1=x").set("Content-Type", "application/json").send("{}");
  expect(bad.status).toBe(400);
  expect((await order(id)).status).toBe("pending");
  expect((await pay(only(), {}, "evt_igual")).status).toBe(200);
  expect((await pay(only(), {}, "evt_igual")).status).toBe(200);
  expect((await order(id)).status).toBe("paid");
  expect(await stock()).toBe(2);
});

it.each([["valor", { amount_received: 1 }], ["moeda", { currency: "usd" }], ["pagamento", { id: "pi_outro" }]])(
  "%s errado não marca como paga e fica sinalizada", async (_n, over) => {
    const id = (await buy(ana, 1)).body.orderId;
    await pay(only(), over);
    expect(await order(id)).toMatchObject({ status: "pending", needs_review: 1 });
  });

it("uma tentativa falhada não cancela; a seguinte paga", async () => {
  const id = (await buy(ana, 1)).body.orderId;
  await notify("payment_intent.payment_failed", only());
  expect((await order(id)).status).toBe("pending");
  await pay(only());
  expect((await order(id)).status).toBe("paid");
});

it("compra abandonada devolve o stock uma só vez", async () => {
  const id = (await buy(ana, 1)).body.orderId;
  expect(await shop.releaseExpiredOrders()).toEqual({ cancelled: 0, kept: 0, failed: 0 });
  await expire();
  expect(await shop.releaseExpiredOrders()).toMatchObject({ cancelled: 1 });
  expect(fake.paymentIntents.cancel).toHaveBeenCalledTimes(1);
  await notify("payment_intent.canceled", only());
  expect(await shop.releaseExpiredOrders()).toMatchObject({ cancelled: 0 });
  expect((await order(id)).status).toBe("cancelled");
  expect(await stock()).toBe(3);
  expect((await buy(ana, 1)).body.error).toBe("checkout_expired");
});

it("se o Stripe não cancelar, o stock fica reservado", async () => {
  await buy(ana, 1);
  await expire();
  fake.paymentIntents.cancel.mockRejectedValueOnce(new Error("rede"));
  expect(await shop.releaseExpiredOrders()).toMatchObject({ failed: 1 });
  expect(await stock()).toBe(2);
});

it("se afinal já estava paga, fica paga", async () => {
  const id = (await buy(ana, 1)).body.orderId;
  Object.assign(only(), { status: "succeeded", amount_received: 1699 });
  await expire();
  await shop.releaseExpiredOrders();
  expect((await order(id)).status).toBe("paid");
  expect(await stock()).toBe(2);
});

it("Multibanco mantém a reserva até ao prazo da referência", async () => {
  const id = (await buy(ana, 1)).body.orderId;
  const next_action = { multibanco_display_details: { expires_at: Math.floor(Date.now() / 1000) + 3 * 86400 } };
  Object.assign(only(), { status: "requires_action", next_action });
  await notify("payment_intent.requires_action", only());
  const days = (new Date((await order(id)).reserved_until).getTime() - Date.now()) / 86400000;
  expect(days).toBeGreaterThan(2.5);
  // Mesmo que o aviso se perca, a limpeza confirma o prazo no Stripe.
  await expire();
  expect(await shop.releaseExpiredOrders()).toMatchObject({ kept: 1 });
  expect((await order(id)).status).toBe("pending");
  await pay(only());
  expect((await order(id)).status).toBe("paid");
});

it("pagamento tardio: paga se houver stock, senão fica sinalizado", async () => {
  const first = (await buy(ana, 1)).body.orderId;
  const pi = only();
  await expire();
  await shop.releaseExpiredOrders();
  await pg.query("update products set stock = 0 where id='cd'");
  await pay(pi);
  expect(await order(first)).toMatchObject({ status: "cancelled", needs_review: 1 });
  await pg.query("update products set stock = 1 where id='cd'");
  await pay(pi);
  expect((await order(first)).status).toBe("paid");
  expect(await stock()).toBe(0);
});

it("ninguém vê a encomenda de outra pessoa", async () => {
  const id = (await buy(ana, 1)).body.orderId;
  await pg.query("update orders set notes = 'nota interna'");
  for (const who of [rui, request(app)]) {
    expect((await who.get(`/api/orders/${id}`)).status).toBe(404);
    expect((await who.get(`/api/orders/${id}/items`)).status).toBe(404);
  }
  const mine = await ana.get(`/api/orders/${id}`);
  expect(mine.body.totalAmount).toBe(1699);
  expect(mine.text).not.toMatch(/nota interna|requestHash|checkoutKey|pi_/);
  expect((await ana.get(`/api/orders/${id}/items`)).body[0]).toMatchObject({ price: 1299, quantity: 1 });
  expect((await chefe.get(`/api/orders/${id}`)).status).toBe(200);
});

it("a lista do cliente também não mostra dados internos", async () => {
  await buy(ana, 1);
  await pg.query("update orders set notes = 'nota interna'");
  const list = await ana.get("/api/customer/orders");
  expect(list.body).toHaveLength(1);
  expect(list.text).not.toMatch(/nota interna|requestHash|checkoutKey|paymentIntentId/);
});

it("apagar um produto vendido só o esconde", async () => {
  const id = (await buy(ana, 1)).body.orderId;
  expect((await chefe.delete("/api/products/cd")).status).toBe(204);
  expect((await pg.query<any>("select is_active from products where id='cd'")).rows).toEqual([{ is_active: 0 }]);
  expect((await ana.get(`/api/orders/${id}/items`)).body).toHaveLength(1);
  expect((await chefe.delete("/api/products/demo")).status).toBe(204);
  expect((await pg.query("select 1 from products where id='demo'")).rows).toHaveLength(0);
});

it("a equipa não marca como paga à mão; cancelar devolve o stock", async () => {
  const id = (await buy(ana, 1)).body.orderId;
  const set = (status: string) => chefe.patch(`/api/admin/orders/${id}/status`).send({ status });
  expect((await set("paid")).status).toBe(409);
  expect((await set("shipped")).status).toBe(409);
  expect((await set("cancelled")).body.status).toBe("cancelled");
  expect(await stock()).toBe(3);
  expect((await set("pending")).status).toBe(409);
});

it("a equipa define portes", async () => {
  const put = (b: unknown) => chefe.put("/api/admin/shipping-rates").send(b as object);
  expect((await put([{ country: "PT", amount: 350 }, { country: "ES", amount: 700 }])).status).toBe(200);
  expect((await request(app).get("/api/shop/config")).body.shippingRates).toHaveLength(2);
  expect((await put([{ country: "PT", amount: 1 }, { country: "PT", amount: 2 }])).status).toBe(400);
  expect((await put([{ country: "Portugal", amount: 1 }])).status).toBe(400);
  expect((await ana.put("/api/admin/shipping-rates").send([])).status).toBe(401);
  expect((await request(app).get("/api/shop/config")).body.shippingRates).toHaveLength(2);
});

it("o orçamento mostra o preço de agora", async () => {
  const ask = () => request(app).post("/api/checkout/quote").send({ items: [{ productId: "cd", quantity: 2 }], country: "PT" });
  expect((await ask()).body).toMatchObject({ subtotal: 2598, shipping: 400, total: 2998 });
  await pg.query("update products set price = 1500 where id='cd'");
  expect((await ask()).body).toMatchObject({ total: 3400 });
  expect((await ask()).text).not.toContain("digitalFileUrl");
});

it("loja fechada: catálogo abre, compra não, avisos do Stripe sim", async () => {
  const id = (await buy(ana, 1)).body.orderId;
  vi.stubEnv("STORE_ENABLED", "false");
  expect((await request(app).get("/api/products")).status).toBe(200);
  expect((await request(app).get("/api/shop/config")).body.open).toBe(false);
  expect((await buy(ana, 2)).body.error).toBe("store_closed");
  await pay(only());
  expect((await order(id)).status).toBe("paid");
});

it("sem textos legais aprovados a compra fica fechada", () => {
  vi.stubEnv("LEGAL_APPROVED", "");
  expect(shop.isStoreOpen()).toBe(false);
});

it("uma chave real só funciona no site verdadeiro", () => {
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_live_x");
  vi.stubEnv("STRIPE_PUBLIC_KEY", "pk_live_x");
  expect(shop.isStoreOpen()).toBe(false);
  vi.stubEnv("APP_ENV", "production");
  expect(shop.isStoreOpen()).toBe(true);
});

it("aceita chaves restritas de sandbox", () => {
  vi.stubEnv("STRIPE_SECRET_KEY", "rkcs_test_x");
  expect(shop.isStoreOpen()).toBe(true);
  vi.stubEnv("STRIPE_SECRET_KEY", "rkcs_live_x");
  expect(shop.isStoreOpen()).toBe(false);
});

it("a chave pública vem do servidor e tem de ser do mesmo modo que a secreta", async () => {
  expect((await request(app).get("/api/shop/config")).body).toMatchObject({ open: true, stripeKey: "pk_test_x" });
  vi.stubEnv("STRIPE_PUBLIC_KEY", "pk_live_x");
  expect(shop.isStoreOpen()).toBe(false);
  expect((await request(app).get("/api/shop/config")).body.stripeKey).toBeUndefined();
  vi.stubEnv("STRIPE_PUBLIC_KEY", "");
  expect(shop.isStoreOpen()).toBe(false);
});
