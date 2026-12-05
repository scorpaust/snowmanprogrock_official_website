ALTER TABLE products ADD CONSTRAINT products_stock_check CHECK (stock >= 0);
ALTER TABLE products ADD CONSTRAINT products_price_check CHECK (price > 0);
ALTER TABLE order_items ADD CONSTRAINT order_items_quantity_check CHECK (quantity BETWEEN 1 AND 20);
ALTER TABLE order_items ADD CONSTRAINT order_items_price_check CHECK (price > 0);

ALTER TABLE orders
  ADD COLUMN shipping_amount integer NOT NULL DEFAULT 0 CHECK (shipping_amount >= 0),
  ADD COLUMN checkout_key text UNIQUE,
  ADD COLUMN request_hash text,
  ADD COLUMN stock_reserved integer NOT NULL DEFAULT 0 CHECK (stock_reserved IN (0, 1)),
  ADD COLUMN reserved_until timestamp,
  ADD COLUMN needs_review integer NOT NULL DEFAULT 0 CHECK (needs_review IN (0, 1));
CREATE INDEX orders_pending_idx ON orders (reserved_until) WHERE status = 'pending';

-- Um preço de portes por país, em cêntimos. Começa vazia: sem preço, não se vende para lá.
CREATE TABLE shipping_rates (
  country text PRIMARY KEY CHECK (country ~ '^[A-Z]{2}$'),
  amount integer NOT NULL CHECK (amount >= 0)
);

-- Cada aviso do Stripe só conta uma vez.
CREATE TABLE stripe_events (
  id text PRIMARY KEY,
  type text NOT NULL,
  received_at timestamp NOT NULL DEFAULT now()
);
