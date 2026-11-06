import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

type SeedProduct = {
  name: string;
  priceKobo: number;
  image: string;
};

const globalForDb = globalThis as unknown as { chellshubDb?: DatabaseSync };

export function dataDir(): string {
  return path.resolve(process.env.DATA_DIR || path.join(process.cwd(), "data"));
}

export function uploadsDir(): string {
  return path.join(dataDir(), "uploads");
}

export function resetDbForTests(): void {
  globalForDb.chellshubDb?.close();
  globalForDb.chellshubDb = undefined;
}

export function getDb(): DatabaseSync {
  if (!globalForDb.chellshubDb) {
    globalForDb.chellshubDb = openDatabase();
  } else {
    ensureSchema(globalForDb.chellshubDb);
  }
  return globalForDb.chellshubDb;
}

function ensureSchema(database: DatabaseSync): void {
  database.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      price_kobo INTEGER CHECK (price_kobo IS NULL OR price_kobo >= 0),
      image_file TEXT NOT NULL,
      is_sample INTEGER NOT NULL DEFAULT 0 CHECK (is_sample IN (0, 1)),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      customer_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      address TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      customer_email TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL CHECK (status IN ('pending', 'confirmed', 'done')),
      payment_status TEXT NOT NULL DEFAULT 'offline' CHECK (payment_status IN ('offline', 'awaiting_payment', 'paid')),
      payment_provider TEXT NOT NULL DEFAULT '' CHECK (payment_provider IN ('', 'paystack', 'flutterwave')),
      payment_reference TEXT NOT NULL DEFAULT '',
      total_kobo INTEGER NOT NULL CHECK (total_kobo >= 0),
      paid_at TEXT NOT NULL DEFAULT '',
      receipt_sent_at TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS order_items (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL REFERENCES orders(id),
      product_id TEXT,
      product_name TEXT NOT NULL,
      unit_price_kobo INTEGER NOT NULL CHECK (unit_price_kobo >= 0),
      quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 99)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS helpers (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL DEFAULT '',
      sections TEXT NOT NULL DEFAULT '',
      paused INTEGER NOT NULL DEFAULT 0 CHECK (paused IN (0, 1)),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      position INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS reviews (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      author_name TEXT NOT NULL,
      rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
      body TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('pending', 'approved')),
      created_at TEXT NOT NULL,
      approved_at TEXT
    ) STRICT;
    CREATE INDEX IF NOT EXISTS reviews_product_status_idx ON reviews (product_id, status, created_at);
  `);
  const columns = database.prepare("PRAGMA table_info(products)").all();
  const names = new Set(columns.map((column) => (typeof column.name === "string" ? column.name : "")));
  if (!names.has("category_id")) {
    database.exec(
      "ALTER TABLE products ADD COLUMN category_id TEXT REFERENCES categories(id) ON DELETE SET NULL",
    );
  }
  migrateOptionalPrice(database);
  migrateOrderAddress(database);
  migrateOrderPayments(database);
  migrateDescription(database);
}

function migrateDescription(database: DatabaseSync): void {
  const columns = database.prepare("PRAGMA table_info(products)").all();
  if (columns.some((column) => column.name === "description")) return;
  database.exec("ALTER TABLE products ADD COLUMN description TEXT NOT NULL DEFAULT ''");
}

function migrateOrderAddress(database: DatabaseSync): void {
  const columns = database.prepare("PRAGMA table_info(orders)").all();
  const names = new Set(columns.map((column) => (typeof column.name === "string" ? column.name : "")));
  if (!names.has("address")) {
    database.exec("ALTER TABLE orders ADD COLUMN address TEXT NOT NULL DEFAULT ''");
  }
  if (!names.has("city")) {
    database.exec("ALTER TABLE orders ADD COLUMN city TEXT NOT NULL DEFAULT ''");
  }
}

function migrateOrderPayments(database: DatabaseSync): void {
  const columns = database.prepare("PRAGMA table_info(orders)").all();
  const names = new Set(columns.map((column) => (typeof column.name === "string" ? column.name : "")));
  if (!names.has("customer_email")) {
    database.exec("ALTER TABLE orders ADD COLUMN customer_email TEXT NOT NULL DEFAULT ''");
  }
  if (!names.has("payment_status")) {
    database.exec("ALTER TABLE orders ADD COLUMN payment_status TEXT NOT NULL DEFAULT 'offline'");
  }
  if (!names.has("payment_provider")) {
    database.exec("ALTER TABLE orders ADD COLUMN payment_provider TEXT NOT NULL DEFAULT ''");
  }
  if (!names.has("payment_reference")) {
    database.exec("ALTER TABLE orders ADD COLUMN payment_reference TEXT NOT NULL DEFAULT ''");
  }
  if (!names.has("paid_at")) {
    database.exec("ALTER TABLE orders ADD COLUMN paid_at TEXT NOT NULL DEFAULT ''");
  }
  if (!names.has("receipt_sent_at")) {
    database.exec("ALTER TABLE orders ADD COLUMN receipt_sent_at TEXT NOT NULL DEFAULT ''");
  }
  database.exec(
    "CREATE UNIQUE INDEX IF NOT EXISTS orders_payment_reference_idx ON orders (payment_reference) WHERE payment_reference <> ''",
  );
}

function migrateOptionalPrice(database: DatabaseSync): void {
  const columns = database.prepare("PRAGMA table_info(products)").all();
  const price = columns.find((column) => column.name === "price_kobo");
  if (!price || price.notnull !== 1) return;
  const hasCategory = columns.some((column) => column.name === "category_id");
  database.exec("BEGIN");
  try {
    database.exec(`
      CREATE TABLE products_price_mig (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        price_kobo INTEGER CHECK (price_kobo IS NULL OR price_kobo >= 0),
        image_file TEXT NOT NULL,
        is_sample INTEGER NOT NULL DEFAULT 0 CHECK (is_sample IN (0, 1)),
        category_id TEXT REFERENCES categories(id) ON DELETE SET NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      ) STRICT;
    `);
    if (hasCategory) {
      database.exec(`
        INSERT INTO products_price_mig (id, name, price_kobo, image_file, is_sample, category_id, created_at, updated_at)
        SELECT id, name, price_kobo, image_file, is_sample, category_id, created_at, updated_at FROM products
      `);
    } else {
      database.exec(`
        INSERT INTO products_price_mig (id, name, price_kobo, image_file, is_sample, created_at, updated_at)
        SELECT id, name, price_kobo, image_file, is_sample, created_at, updated_at FROM products
      `);
    }
    database.exec("DROP TABLE products");
    database.exec("ALTER TABLE products_price_mig RENAME TO products");
    database.exec("COMMIT");
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}

function openDatabase(): DatabaseSync {
  const dir = dataDir();
  fs.mkdirSync(dir, { recursive: true });
  fs.mkdirSync(path.join(dir, "uploads"), { recursive: true });

  const database = new DatabaseSync(path.join(dir, "chellshub.sqlite"), { timeout: 5000 });
  ensureSchema(database);
  seedIfNeeded(database);
  return database;
}

function seedIfNeeded(database: DatabaseSync): void {
  const already = database.prepare("SELECT value FROM app_meta WHERE key = ?").get("seeded");
  if (already?.value === "1") return;

  const countRow = database.prepare("SELECT COUNT(*) AS n FROM products").get();
  const count = typeof countRow?.n === "number" ? countRow.n : 0;
  if (count > 0) {
    database.prepare("INSERT INTO app_meta (key, value) VALUES ('seeded', '1')").run();
    return;
  }

  const seedPath = path.join(process.cwd(), "seed", "products.json");
  if (!fs.existsSync(seedPath)) {
    throw new Error("Sample products could not be loaded. The seed folder is missing.");
  }
  const products = JSON.parse(fs.readFileSync(seedPath, "utf8")) as SeedProduct[];
  const insert = database.prepare(
    `INSERT INTO products (id, name, price_kobo, image_file, is_sample, created_at, updated_at)
     VALUES (?, ?, ?, ?, 1, ?, ?)`,
  );
  const started = Date.now();

  database.exec("BEGIN");
  try {
    products.forEach((product, index) => {
      if (!product.name || !Number.isInteger(product.priceKobo) || !product.image) {
        throw new Error("Sample product data is incomplete.");
      }
      const source = path.join(process.cwd(), "seed", "images", product.image);
      if (!fs.existsSync(source)) {
        throw new Error(`Sample photo is missing: ${product.image}`);
      }
      fs.copyFileSync(source, path.join(uploadsDir(), product.image));
      const stamp = new Date(started - index * 1000).toISOString();
      insert.run(crypto.randomUUID(), product.name, product.priceKobo, product.image, stamp, stamp);
    });
    database.prepare("INSERT INTO app_meta (key, value) VALUES ('seeded', '1')").run();
    database.exec("COMMIT");
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}
