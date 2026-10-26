import { getDb } from "@/lib/db";
import { describePrice } from "@/lib/money";
import { deleteLocalImage } from "@/lib/sqlite/files";
import type { Product, ProductInput, ProductUpdate } from "@/lib/products";

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function mapProduct(row: Record<string, unknown>): Product {
  const rawPrice = row.price_kobo;
  if (rawPrice !== null && typeof rawPrice !== "number") {
    throw new Error("A product price could not be read.");
  }
  const priceKobo = rawPrice;
  const price = describePrice(priceKobo);
  const imageFile = text(row.image_file);
  const categoryId = text(row.category_id);
  return {
    id: text(row.id),
    name: text(row.name),
    description: text(row.description),
    priceKobo,
    priceLabel: price.priceLabel,
    priceInput: price.priceInput,
    imageFile,
    imageUrl: `/media/${encodeURIComponent(imageFile)}?v=${encodeURIComponent(text(row.updated_at))}`,
    isSample: row.is_sample === 1,
    categoryId: categoryId || null,
    categoryName: text(row.category_name) || null,
    categorySlug: text(row.category_slug) || null,
    createdAt: text(row.created_at),
    updatedAt: text(row.updated_at),
  };
}

const PRODUCT_SELECT = `
  SELECT p.id, p.name, p.description, p.price_kobo, p.image_file, p.is_sample, p.created_at, p.updated_at, p.category_id,
         c.name AS category_name, c.slug AS category_slug
  FROM products p
  LEFT JOIN categories c ON c.id = p.category_id
`;

export function listProducts(): Product[] {
  const rows = getDb()
    .prepare(`${PRODUCT_SELECT} ORDER BY p.created_at DESC, p.name COLLATE NOCASE ASC`)
    .all();
  return rows.map(mapProduct);
}

export function getProduct(id: string): Product | null {
  const row = getDb().prepare(`${PRODUCT_SELECT} WHERE p.id = ?`).get(id);
  return row ? mapProduct(row) : null;
}

function imageStillUsed(fileName: string, exceptId = ""): boolean {
  const row = getDb()
    .prepare("SELECT id FROM products WHERE image_file = ? AND id <> ? LIMIT 1")
    .get(fileName, exceptId);
  return Boolean(row);
}

export function createProduct(input: ProductInput): Product {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  getDb()
    .prepare(
      `INSERT INTO products (id, name, description, price_kobo, image_file, is_sample, category_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?)`,
    )
    .run(id, input.name, input.description ?? "", input.priceKobo, input.imageFile, input.categoryId ?? null, now, now);
  const product = getProduct(id);
  if (!product) throw new Error("Product was not saved.");
  return product;
}

export function updateProduct(id: string, input: ProductUpdate): Product | null {
  const existing = getProduct(id);
  if (!existing) return null;

  const imageFile = input.imageFile ?? existing.imageFile;
  const categoryId = input.categoryId === undefined ? existing.categoryId : input.categoryId;
  const description = input.description ?? existing.description;
  getDb()
    .prepare(
      `UPDATE products
       SET name = ?, description = ?, price_kobo = ?, image_file = ?, category_id = ?, updated_at = ?
       WHERE id = ?`,
    )
    .run(input.name, description, input.priceKobo, imageFile, categoryId, new Date().toISOString(), id);

  if (input.imageFile && input.imageFile !== existing.imageFile && !imageStillUsed(existing.imageFile)) {
    deleteLocalImage(existing.imageFile);
  }
  return getProduct(id);
}

export function removeProduct(id: string): boolean {
  const existing = getProduct(id);
  if (!existing) return false;
  const result = getDb().prepare("DELETE FROM products WHERE id = ?").run(id);
  if (Number(result.changes) < 1) return false;
  if (!imageStillUsed(existing.imageFile)) deleteLocalImage(existing.imageFile);
  return true;
}
