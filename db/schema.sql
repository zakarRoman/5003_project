-- ============================================================================
-- Olist Brazilian E-Commerce Relational Database Schema (SQLite, 3NF)
-- ============================================================================

PRAGMA foreign_keys = ON;

-- 1. Product Category Translations (Lookup Table)
CREATE TABLE IF NOT EXISTS product_categories (
    category_name         TEXT PRIMARY KEY,
    category_name_english TEXT NOT NULL
);

-- 2. Geolocation (Deduplicated by 5-digit Brazilian zip code prefix)
CREATE TABLE IF NOT EXISTS geolocation (
    zip_code_prefix TEXT PRIMARY KEY,
    geolocation_lat REAL NOT NULL,
    geolocation_lng REAL NOT NULL,
    city            TEXT NOT NULL,
    state           TEXT NOT NULL CHECK (length(state) = 2)
);

-- 3. Customers (Order-scoped customer_id + account-scoped customer_unique_id)
CREATE TABLE IF NOT EXISTS customers (
    customer_id              TEXT PRIMARY KEY,
    customer_unique_id       TEXT NOT NULL,
    customer_zip_code_prefix TEXT NOT NULL,
    customer_city            TEXT NOT NULL,
    customer_state           TEXT NOT NULL CHECK (length(customer_state) = 2)
);

-- 4. Sellers
CREATE TABLE IF NOT EXISTS sellers (
    seller_id              TEXT PRIMARY KEY,
    seller_zip_code_prefix TEXT NOT NULL,
    seller_city            TEXT NOT NULL,
    seller_state           TEXT NOT NULL CHECK (length(seller_state) = 2)
);

-- 5. Products
CREATE TABLE IF NOT EXISTS products (
    product_id                 TEXT PRIMARY KEY,
    product_category_name      TEXT REFERENCES product_categories(category_name)
                                    ON UPDATE CASCADE ON DELETE SET NULL,
    product_name_length        INTEGER CHECK (product_name_length IS NULL OR product_name_length >= 0),
    product_description_length INTEGER CHECK (product_description_length IS NULL OR product_description_length >= 0),
    product_photos_qty         INTEGER CHECK (product_photos_qty IS NULL OR product_photos_qty >= 0),
    product_weight_g           REAL    CHECK (product_weight_g IS NULL OR product_weight_g >= 0),
    product_length_cm          REAL    CHECK (product_length_cm IS NULL OR product_length_cm >= 0),
    product_height_cm          REAL    CHECK (product_height_cm IS NULL OR product_height_cm >= 0),
    product_width_cm           REAL    CHECK (product_width_cm IS NULL OR product_width_cm >= 0)
);

-- 6. Orders
CREATE TABLE IF NOT EXISTS orders (
    order_id                      TEXT PRIMARY KEY,
    customer_id                   TEXT NOT NULL REFERENCES customers(customer_id)
                                       ON UPDATE CASCADE ON DELETE RESTRICT,
    order_status                  TEXT NOT NULL CHECK (order_status IN (
                                      'created', 'approved', 'invoiced', 'processing',
                                      'shipped', 'delivered', 'unavailable', 'canceled'
                                  )),
    order_purchase_timestamp      TEXT NOT NULL,
    order_approved_at             TEXT,
    order_delivered_carrier_date  TEXT,
    order_delivered_customer_date TEXT,
    order_estimated_delivery_date TEXT
);

-- 7. Order Items (Composite PK: order_id, order_item_id)
CREATE TABLE IF NOT EXISTS order_items (
    order_id            TEXT    NOT NULL REFERENCES orders(order_id)
                                ON UPDATE CASCADE ON DELETE CASCADE,
    order_item_id       INTEGER NOT NULL CHECK (order_item_id >= 1),
    product_id          TEXT    NOT NULL REFERENCES products(product_id)
                                ON UPDATE CASCADE ON DELETE RESTRICT,
    seller_id           TEXT    NOT NULL REFERENCES sellers(seller_id)
                                ON UPDATE CASCADE ON DELETE RESTRICT,
    shipping_limit_date TEXT    NOT NULL,
    price               REAL    NOT NULL CHECK (price >= 0),
    freight_value       REAL    NOT NULL CHECK (freight_value >= 0),
    PRIMARY KEY (order_id, order_item_id)
);

-- 8. Order Payments (Composite PK: order_id, payment_sequential)
CREATE TABLE IF NOT EXISTS order_payments (
    order_id             TEXT    NOT NULL REFERENCES orders(order_id)
                                 ON UPDATE CASCADE ON DELETE CASCADE,
    payment_sequential   INTEGER NOT NULL CHECK (payment_sequential >= 1),
    payment_type         TEXT    NOT NULL CHECK (payment_type IN (
                                     'credit_card', 'boleto', 'voucher', 'debit_card', 'not_defined'
                                 )),
    payment_installments INTEGER NOT NULL CHECK (payment_installments >= 0),
    payment_value        REAL    NOT NULL CHECK (payment_value >= 0),
    PRIMARY KEY (order_id, payment_sequential)
);

-- 9. Order Reviews (Composite PK: review_id, order_id — Olist review_id can span orders)
CREATE TABLE IF NOT EXISTS order_reviews (
    review_id               TEXT    NOT NULL,
    order_id                TEXT    NOT NULL REFERENCES orders(order_id)
                                    ON UPDATE CASCADE ON DELETE CASCADE,
    review_score            INTEGER NOT NULL CHECK (review_score BETWEEN 1 AND 5),
    review_comment_title    TEXT,
    review_comment_message  TEXT,
    review_creation_date    TEXT,
    review_answer_timestamp TEXT,
    PRIMARY KEY (review_id, order_id)
);

-- ============================================================================
-- Analytical & Administrative Indexes
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_customers_unique_id
    ON customers(customer_unique_id, customer_id);

CREATE INDEX IF NOT EXISTS idx_customers_id_unique
    ON customers(customer_id, customer_unique_id);

CREATE INDEX IF NOT EXISTS idx_customers_state
    ON customers(customer_state);

CREATE INDEX IF NOT EXISTS idx_customers_zip
    ON customers(customer_zip_code_prefix);

CREATE INDEX IF NOT EXISTS idx_sellers_state
    ON sellers(seller_state);

CREATE INDEX IF NOT EXISTS idx_products_category
    ON products(product_category_name);

CREATE INDEX IF NOT EXISTS idx_orders_customer_id
    ON orders(customer_id, order_status, order_id, order_purchase_timestamp);

CREATE INDEX IF NOT EXISTS idx_orders_status
    ON orders(order_status);

CREATE INDEX IF NOT EXISTS idx_orders_purchase_ts
    ON orders(order_purchase_timestamp);

CREATE INDEX IF NOT EXISTS idx_orders_status_purchase_ts
    ON orders(order_status, order_purchase_timestamp, customer_id, order_id);

CREATE INDEX IF NOT EXISTS idx_orders_delivery_covering
    ON orders(order_id, order_status, order_purchase_timestamp, order_delivered_customer_date, order_estimated_delivery_date);

CREATE INDEX IF NOT EXISTS idx_order_items_product_id
    ON order_items(product_id, order_id, price);

CREATE INDEX IF NOT EXISTS idx_order_items_seller_id
    ON order_items(seller_id, order_id, price, freight_value);

CREATE INDEX IF NOT EXISTS idx_order_items_covering
    ON order_items(order_id, product_id, seller_id, price, freight_value);

CREATE INDEX IF NOT EXISTS idx_order_payments_type
    ON order_payments(payment_type);

CREATE INDEX IF NOT EXISTS idx_order_reviews_order_id
    ON order_reviews(order_id, review_score);

CREATE INDEX IF NOT EXISTS idx_order_reviews_score
    ON order_reviews(review_score);
