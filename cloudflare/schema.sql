CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  price_uah INTEGER NOT NULL CHECK(price_uah >= 0),
  stock INTEGER NOT NULL DEFAULT 0 CHECK(stock >= 0),
  active INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  customer_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  delivery_address TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  total_uah INTEGER NOT NULL CHECK(total_uah >= 0),
  status TEXT NOT NULL DEFAULT 'Új',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES products(id),
  product_name TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK(quantity > 0),
  unit_price_uah INTEGER NOT NULL CHECK(unit_price_uah >= 0)
);

INSERT OR IGNORE INTO products (id, name, price_uah, stock, active) VALUES
  ('brizseko', 'Brizséko', 60, 0, 1),
  ('mircsek', 'Mircsék', 50, 0, 1),
  ('colito', 'Colito', 50, 0, 1),
  ('brizseko-fagyi', 'Brizséko Fagylalt (8 db)', 80, 0, 1);
