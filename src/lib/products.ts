import { getDb } from "@/lib/db";
import { deleteStoredImage } from "@/lib/images";
import { formatNaira, koboToInput } from "@/lib/money";

export type Product = {
  id: string;
  name: string;
  priceKobo: number;
  priceLabel: string;
  priceInput: string;
  imageFile: string;
  isSample: boolean;
  createdAt: string;
  updatedAt: string;
};

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function mapProduct(row: Record<string, unknown>): Product {
  const priceKobo = row.price_kobo;
  if (typeof priceKobo !== "number") {
    throw new Error("A product price could not be read.");
  }
  return {
    id: text(row.id),
    name: text(row.name),
    priceKobo,
    priceLabel: formatNaira(priceKobo),
    priceInput: koboToInput(priceKobo),
    imageFile: text(row.image_file),
    isSample: row.is_sample === 1,
    createdAt: text(row.created_at),
    updatedAt: text(row.updated_at),
  };
}

export function listProducts(): Product[] {
  const rows = getDb()
    .prepare("SELECT * FROM products ORDER BY created_at DESC, name COLLATE NOCASE ASC")
    .all();
  return rows.map(mapProduct);
}

export function getProduct(id: string): Product | null {
  const row = getDb().prepare("SELECT * FROM products WHERE id = ?").get(id);
  return row ? mapProduct(row) : null;
}

function imageStillUsed(fileName: string, exceptId = ""): boolean {
  const row = getDb()
    .prepare("SELECT id FROM products WHERE image_file = ? AND id <> ? LIMIT 1")
    .get(fileName, exceptId);
  return Boolean(row);
}

export function createProduct(input: { name: string; priceKobo: number; imageFile: string }): Product {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  getDb()
    .prepare(
      `INSERT INTO products (id, name, price_kobo, image_file, is_sample, created_at, updated_at)
       VALUES (?, ?, ?, ?, 0, ?, ?)`,
    )
    .run(id, input.name, input.priceKobo, input.imageFile, now, now);
  const product = getProduct(id);
  if (!product) throw new Error("Product was not saved.");
  return product;
}

export function updateProduct(
  id: string,
  input: { name: string; priceKobo: number; imageFile?: string },
): Product | null {
  const existing = getProduct(id);
  if (!existing) return null;

  const imageFile = input.imageFile ?? existing.imageFile;
  getDb()
    .prepare(
      `UPDATE products
       SET name = ?, price_kobo = ?, image_file = ?, updated_at = ?
       WHERE id = ?`,
    )
    .run(input.name, input.priceKobo, imageFile, new Date().toISOString(), id);

  if (input.imageFile && input.imageFile !== existing.imageFile && !imageStillUsed(existing.imageFile)) {
    deleteStoredImage(existing.imageFile);
  }
  return getProduct(id);
}

export function removeProduct(id: string): boolean {
  const existing = getProduct(id);
  if (!existing) return false;
  const result = getDb().prepare("DELETE FROM products WHERE id = ?").run(id);
  if (Number(result.changes) < 1) return false;
  if (!imageStillUsed(existing.imageFile)) deleteStoredImage(existing.imageFile);
  return true;
}
