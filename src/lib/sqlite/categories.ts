import { getDb } from "@/lib/db";
import type { Category, CategoryResult } from "@/lib/categories";

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function mapCategory(row: Record<string, unknown>): Category {
  const position = row.position;
  if (typeof position !== "number") throw new Error("A category could not be read.");
  return {
    id: text(row.id),
    name: text(row.name),
    slug: text(row.slug),
    position,
  };
}

export function listCategories(): Category[] {
  const rows = getDb().prepare("SELECT * FROM categories ORDER BY position ASC, name COLLATE NOCASE ASC").all();
  return rows.map(mapCategory);
}

export function getCategory(id: string): Category | null {
  const row = getDb().prepare("SELECT * FROM categories WHERE id = ?").get(id);
  return row ? mapCategory(row) : null;
}

export function insertCategory(input: { name: string; slug: string; position: number }): CategoryResult {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  getDb()
    .prepare(
      `INSERT INTO categories (id, name, slug, position, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(id, input.name, input.slug, input.position, now, now);
  const category = getCategory(id);
  if (!category) return { ok: false, message: "The category could not be saved. Please try again." };
  return { ok: true, category };
}

export function renameCategory(id: string, name: string): CategoryResult {
  const now = new Date().toISOString();
  const result = getDb().prepare("UPDATE categories SET name = ?, updated_at = ? WHERE id = ?").run(name, now, id);
  if (Number(result.changes) < 1) return { ok: false, message: "That category is no longer in the list." };
  const category = getCategory(id);
  if (!category) return { ok: false, message: "That category is no longer in the list." };
  return { ok: true, category };
}

export function setPositions(updates: { id: string; position: number }[]): void {
  const statement = getDb().prepare("UPDATE categories SET position = ?, updated_at = ? WHERE id = ?");
  const now = new Date().toISOString();
  const database = getDb();
  database.exec("BEGIN");
  try {
    for (const update of updates) statement.run(update.position, now, update.id);
    database.exec("COMMIT");
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}

export function detachProducts(categoryId: string): void {
  getDb().prepare("UPDATE products SET category_id = NULL WHERE category_id = ?").run(categoryId);
}

export function removeCategory(id: string): void {
  getDb().prepare("DELETE FROM categories WHERE id = ?").run(id);
}
