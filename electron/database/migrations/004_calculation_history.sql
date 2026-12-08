-- Migration 004: Add calculation_history and calculation_items snapshot tables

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
