-- WeightFlow SQLite canonical schema
-- Note: migrations/001_init.sql is the authoritative initial migration executed at runtime.

CREATE TABLE IF NOT EXISTS schema_migrations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  applied_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_name TEXT NOT NULL UNIQUE,
  weight REAL NOT NULL CHECK (weight > 0),
  qty INTEGER NOT NULL CHECK (qty > 0),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_products_name_lower
  ON products (LOWER(product_name));

CREATE TABLE IF NOT EXISTS conversations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  conversation_id INTEGER NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content TEXT NOT NULL,
  attachment_path TEXT,
  attachment_name TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_conversations_updated_at
  ON conversations (updated_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_messages_conversation_id
  ON messages (conversation_id, id ASC);

CREATE TABLE IF NOT EXISTS product_aliases (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  alias_normalized TEXT NOT NULL UNIQUE,
  alias_raw TEXT NOT NULL,
  product_id INTEGER NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_product_aliases_product_id
  ON product_aliases (product_id);

CREATE TABLE IF NOT EXISTS calculation_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  conversation_id INTEGER NOT NULL,
  message_id INTEGER,
  invoice_filename TEXT NOT NULL,
  total_pieces INTEGER NOT NULL,
  total_boxes INTEGER NOT NULL,
  total_weight REAL NOT NULL,
  calculation_date DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
  FOREIGN KEY (message_id) REFERENCES messages(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS calculation_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  calculation_id INTEGER NOT NULL,
  product_id INTEGER,
  product_name TEXT NOT NULL,
  extracted_name TEXT,
  invoice_qty INTEGER NOT NULL,
  box_qty INTEGER NOT NULL,
  required_boxes INTEGER NOT NULL,
  box_weight REAL NOT NULL,
  total_weight REAL NOT NULL,
  FOREIGN KEY (calculation_id) REFERENCES calculation_history(id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_calculation_history_conversation
  ON calculation_history (conversation_id, id DESC);

CREATE INDEX IF NOT EXISTS idx_calculation_items_calc_id
  ON calculation_items (calculation_id, id ASC);
