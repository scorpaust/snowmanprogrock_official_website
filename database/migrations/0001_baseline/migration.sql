-- Estrutura igual à da base que vinha do Replit.

CREATE TABLE band_members (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    role text NOT NULL,
    role_en text,
    role_fr text,
    role_es text,
    role_de text,
    image text,
    display_order integer DEFAULT 0 NOT NULL,
    is_active integer DEFAULT 1 NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);

CREATE TABLE biography (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    content text NOT NULL,
    content_en text,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    content_fr text,
    content_es text,
    content_de text,
    band_image text
);

CREATE TABLE categories (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    name_en text,
    slug text NOT NULL,
    description text,
    description_en text,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    name_fr text,
    name_es text,
    name_de text,
    description_fr text,
    description_es text,
    description_de text
);

CREATE TABLE comments (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    user_id character varying NOT NULL,
    content_type text NOT NULL,
    content_id character varying NOT NULL,
    comment text NOT NULL,
    is_approved integer DEFAULT 0 NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    user_profile_id character varying,
    user_name text,
    user_avatar text,
    user_total_comments integer DEFAULT 0
);

CREATE TABLE contacts (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    ticket_id text NOT NULL,
    type text NOT NULL,
    name text NOT NULL,
    email text NOT NULL,
    phone text,
    message text NOT NULL,
    status text DEFAULT 'received'::text NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    event_date text,
    event_location text,
    expected_attendees text,
    partnership_type text,
    company_name text,
    store_inquiry_type text,
    outlet_name text,
    deadline text
);

CREATE TABLE download_tokens (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    order_item_id character varying NOT NULL,
    product_id character varying NOT NULL,
    user_id character varying NOT NULL,
    token text NOT NULL,
    downloads_used integer DEFAULT 0 NOT NULL,
    max_downloads integer DEFAULT 5 NOT NULL,
    expires_at timestamp without time zone NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);

CREATE TABLE events (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    title text NOT NULL,
    title_en text,
    venue text NOT NULL,
    city text NOT NULL,
    country text NOT NULL,
    event_date timestamp without time zone NOT NULL,
    description text,
    description_en text,
    ticket_link text,
    title_fr text,
    title_es text,
    title_de text,
    description_fr text,
    description_es text,
    description_de text
);

CREATE TABLE gallery (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    type text NOT NULL,
    url text NOT NULL,
    thumbnail text,
    caption text,
    caption_en text,
    uploaded_at timestamp without time zone DEFAULT now() NOT NULL,
    caption_fr text,
    caption_es text,
    caption_de text
);

CREATE TABLE news (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    title text NOT NULL,
    title_en text,
    content text NOT NULL,
    content_en text,
    images text[] DEFAULT ARRAY[]::text[] NOT NULL,
    published_at timestamp without time zone DEFAULT now() NOT NULL,
    featured integer DEFAULT 0 NOT NULL,
    title_fr text,
    title_es text,
    title_de text,
    content_fr text,
    content_es text,
    content_de text,
    video_urls text[] DEFAULT ARRAY[]::text[] NOT NULL
);

CREATE TABLE order_items (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    order_id character varying NOT NULL,
    product_id character varying NOT NULL,
    product_name text NOT NULL,
    quantity integer NOT NULL,
    price integer NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);

CREATE TABLE orders (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    order_number text NOT NULL,
    customer_name text NOT NULL,
    customer_email text NOT NULL,
    customer_phone text,
    shipping_address text,
    billing_address text,
    total_amount integer NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    payment_method text,
    payment_intent_id text,
    notes text,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    user_id character varying
);

CREATE TABLE products (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    name_en text,
    description text NOT NULL,
    description_en text,
    price integer NOT NULL,
    type text NOT NULL,
    category_id character varying NOT NULL,
    images text[] DEFAULT ARRAY[]::text[] NOT NULL,
    stock integer DEFAULT 0 NOT NULL,
    download_url text,
    is_active integer DEFAULT 1 NOT NULL,
    featured integer DEFAULT 0 NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    name_fr text,
    name_es text,
    name_de text,
    description_fr text,
    description_es text,
    description_de text,
    digital_file_url text
);

CREATE TABLE spotify_settings (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    embed_url text NOT NULL,
    display_type text DEFAULT 'player'::text NOT NULL,
    is_active integer DEFAULT 1 NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);

CREATE TABLE user_profiles (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    email text NOT NULL,
    password text NOT NULL,
    name text NOT NULL,
    phone text,
    address text,
    city text,
    postal_code text,
    country text DEFAULT 'Portugal'::text,
    is_active integer DEFAULT 1 NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    avatar text,
    biography text,
    musical_tastes text,
    preferred_payment_method text,
    total_comments integer DEFAULT 0
);

CREATE TABLE user_sessions (
    sid character varying NOT NULL,
    sess json NOT NULL,
    expire timestamp(6) without time zone NOT NULL
);

CREATE TABLE users (
    id character varying DEFAULT gen_random_uuid() NOT NULL,
    username text NOT NULL,
    password text NOT NULL,
    role text DEFAULT 'editor'::text NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    email text DEFAULT ''::text NOT NULL,
    is_active integer DEFAULT 1 NOT NULL
);

ALTER TABLE ONLY band_members
    ADD CONSTRAINT band_members_pkey PRIMARY KEY (id);

ALTER TABLE ONLY biography
    ADD CONSTRAINT biography_pkey PRIMARY KEY (id);

ALTER TABLE ONLY categories
    ADD CONSTRAINT categories_pkey PRIMARY KEY (id);

ALTER TABLE ONLY categories
    ADD CONSTRAINT categories_slug_unique UNIQUE (slug);

ALTER TABLE ONLY comments
    ADD CONSTRAINT comments_pkey PRIMARY KEY (id);

ALTER TABLE ONLY contacts
    ADD CONSTRAINT contacts_pkey PRIMARY KEY (id);

ALTER TABLE ONLY contacts
    ADD CONSTRAINT contacts_ticket_id_unique UNIQUE (ticket_id);

ALTER TABLE ONLY download_tokens
    ADD CONSTRAINT download_tokens_pkey PRIMARY KEY (id);

ALTER TABLE ONLY download_tokens
    ADD CONSTRAINT download_tokens_token_key UNIQUE (token);

ALTER TABLE ONLY events
    ADD CONSTRAINT events_pkey PRIMARY KEY (id);

ALTER TABLE ONLY gallery
    ADD CONSTRAINT gallery_pkey PRIMARY KEY (id);

ALTER TABLE ONLY news
    ADD CONSTRAINT news_pkey PRIMARY KEY (id);

ALTER TABLE ONLY order_items
    ADD CONSTRAINT order_items_pkey PRIMARY KEY (id);

ALTER TABLE ONLY orders
    ADD CONSTRAINT orders_order_number_unique UNIQUE (order_number);

ALTER TABLE ONLY orders
    ADD CONSTRAINT orders_pkey PRIMARY KEY (id);

ALTER TABLE ONLY products
    ADD CONSTRAINT products_pkey PRIMARY KEY (id);

ALTER TABLE ONLY spotify_settings
    ADD CONSTRAINT spotify_settings_pkey PRIMARY KEY (id);

ALTER TABLE ONLY user_profiles
    ADD CONSTRAINT user_profiles_email_key UNIQUE (email);

ALTER TABLE ONLY user_profiles
    ADD CONSTRAINT user_profiles_pkey PRIMARY KEY (id);

ALTER TABLE ONLY user_sessions
    ADD CONSTRAINT user_sessions_pkey PRIMARY KEY (sid);

ALTER TABLE ONLY users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);

ALTER TABLE ONLY users
    ADD CONSTRAINT users_username_unique UNIQUE (username);

CREATE INDEX "IDX_session_expire" ON user_sessions USING btree (expire);

CREATE UNIQUE INDEX users_email_unique ON users USING btree (email);

ALTER TABLE ONLY comments
    ADD CONSTRAINT comments_user_id_fkey FOREIGN KEY (user_id) REFERENCES user_profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY download_tokens
    ADD CONSTRAINT download_tokens_order_item_id_fkey FOREIGN KEY (order_item_id) REFERENCES order_items(id) ON DELETE CASCADE;

ALTER TABLE ONLY download_tokens
    ADD CONSTRAINT download_tokens_product_id_fkey FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE RESTRICT;

ALTER TABLE ONLY download_tokens
    ADD CONSTRAINT download_tokens_user_id_fkey FOREIGN KEY (user_id) REFERENCES user_profiles(id) ON DELETE CASCADE;

ALTER TABLE ONLY order_items
    ADD CONSTRAINT order_items_order_id_orders_id_fk FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE;

ALTER TABLE ONLY order_items
    ADD CONSTRAINT order_items_product_id_products_id_fk FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE RESTRICT;

ALTER TABLE ONLY orders
    ADD CONSTRAINT orders_user_id_fkey FOREIGN KEY (user_id) REFERENCES user_profiles(id) ON DELETE SET NULL;

ALTER TABLE ONLY products
    ADD CONSTRAINT products_category_id_categories_id_fk FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT;
