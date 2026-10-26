import type { Review } from "@/lib/review-format";
import { ReviewsNotReadyError, type ReviewInput } from "@/lib/reviews";
import { supabaseAdmin } from "@/lib/supabase/client";

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function productName(row: Record<string, unknown>): string {
  const embedded = row.products;
  if (!embedded || typeof embedded !== "object" || Array.isArray(embedded)) return "";
  return text((embedded as Record<string, unknown>).name);
}

function mapReview(row: Record<string, unknown>): Review {
  const rating = typeof row.rating === "number" ? row.rating : Number(row.rating);
  return {
    id: text(row.id),
    productId: text(row.product_id),
    productName: productName(row),
    authorName: text(row.author_name),
    rating: Number.isInteger(rating) ? rating : 0,
    body: text(row.body),
    status: row.status === "approved" ? "approved" : "pending",
    createdAt: text(row.created_at),
    approvedAt: text(row.approved_at) || null,
  };
}

// Before the reviews migration runs, the reviews table does not exist.
function fail(error: { code?: string; message: string }): never {
  if (
    error.code === "PGRST205" ||
    error.code === "42P01" ||
    /could not find the table|relation "?(public\.)?reviews"? does not exist/i.test(error.message)
  ) {
    throw new ReviewsNotReadyError();
  }
  throw new Error(error.message);
}

const REVIEW_SELECT = "*, products(name)";

export async function listApprovedReviews(productId: string): Promise<Review[]> {
  const { data, error } = await supabaseAdmin()
    .from("reviews")
    .select(REVIEW_SELECT)
    .eq("product_id", productId)
    .eq("status", "approved")
    .order("approved_at", { ascending: false });
  if (error) fail(error);
  return (data ?? []).map((row) => mapReview(row as Record<string, unknown>));
}

export async function listReviews(): Promise<Review[]> {
  const { data, error } = await supabaseAdmin()
    .from("reviews")
    .select(REVIEW_SELECT)
    .order("created_at", { ascending: false });
  if (error) fail(error);
  return (data ?? []).map((row) => mapReview(row as Record<string, unknown>));
}

export async function countPendingReviews(): Promise<number> {
  const { count, error } = await supabaseAdmin()
    .from("reviews")
    .select("id", { count: "exact", head: true })
    .eq("status", "pending");
  if (error) fail(error);
  return count ?? 0;
}

export async function createReview(input: ReviewInput): Promise<Review> {
  const id = crypto.randomUUID();
  const { data, error } = await supabaseAdmin()
    .from("reviews")
    .insert({
      id,
      product_id: input.productId,
      author_name: input.authorName,
      rating: input.rating,
      body: input.body,
      status: "pending",
      created_at: new Date().toISOString(),
    })
    .select(REVIEW_SELECT)
    .single();
  if (error) fail(error);
  return mapReview(data as Record<string, unknown>);
}

export async function approveReview(id: string): Promise<boolean> {
  const { error, count } = await supabaseAdmin()
    .from("reviews")
    .update({ status: "approved", approved_at: new Date().toISOString() }, { count: "exact" })
    .eq("id", id)
    .eq("status", "pending");
  if (error) fail(error);
  return Boolean(count);
}

export async function removeReview(id: string): Promise<boolean> {
  const { error, count } = await supabaseAdmin().from("reviews").delete({ count: "exact" }).eq("id", id);
  if (error) fail(error);
  return Boolean(count);
}
