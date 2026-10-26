import { getDb } from "@/lib/db";
import type { Review } from "@/lib/review-format";
import type { ReviewInput } from "@/lib/reviews";

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function mapReview(row: Record<string, unknown>): Review {
  return {
    id: text(row.id),
    productId: text(row.product_id),
    productName: text(row.product_name),
    authorName: text(row.author_name),
    rating: typeof row.rating === "number" ? row.rating : 0,
    body: text(row.body),
    status: row.status === "approved" ? "approved" : "pending",
    createdAt: text(row.created_at),
    approvedAt: text(row.approved_at) || null,
  };
}

const REVIEW_SELECT = `
  SELECT r.id, r.product_id, r.author_name, r.rating, r.body, r.status, r.created_at, r.approved_at,
         p.name AS product_name
  FROM reviews r
  JOIN products p ON p.id = r.product_id
`;

export function listApprovedReviews(productId: string): Review[] {
  const rows = getDb()
    .prepare(`${REVIEW_SELECT} WHERE r.product_id = ? AND r.status = 'approved' ORDER BY r.approved_at DESC, r.created_at DESC`)
    .all(productId);
  return rows.map(mapReview);
}

export function listReviews(): Review[] {
  const rows = getDb().prepare(`${REVIEW_SELECT} ORDER BY r.created_at DESC`).all();
  return rows.map(mapReview);
}

export function countPendingReviews(): number {
  const row = getDb().prepare("SELECT COUNT(*) AS n FROM reviews WHERE status = 'pending'").get();
  return typeof row?.n === "number" ? row.n : 0;
}

export function createReview(input: ReviewInput): Review {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  getDb()
    .prepare(
      `INSERT INTO reviews (id, product_id, author_name, rating, body, status, created_at)
       VALUES (?, ?, ?, ?, ?, 'pending', ?)`,
    )
    .run(id, input.productId, input.authorName, input.rating, input.body, now);
  const row = getDb().prepare(`${REVIEW_SELECT} WHERE r.id = ?`).get(id);
  if (!row) throw new Error("Review was not saved.");
  return mapReview(row);
}

export function approveReview(id: string): boolean {
  const result = getDb()
    .prepare("UPDATE reviews SET status = 'approved', approved_at = ? WHERE id = ? AND status = 'pending'")
    .run(new Date().toISOString(), id);
  return Number(result.changes) > 0;
}

export function removeReview(id: string): boolean {
  const result = getDb().prepare("DELETE FROM reviews WHERE id = ?").run(id);
  return Number(result.changes) > 0;
}
