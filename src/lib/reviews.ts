import type { Review } from "@/lib/review-format";
import { storageMode } from "@/lib/supabase/env";

export type ReviewInput = {
  productId: string;
  authorName: string;
  rating: number;
  body: string;
};

// Thrown by the Supabase store when the reviews table does not exist yet.
export class ReviewsNotReadyError extends Error {
  constructor() {
    super("Reviews need the latest database update.");
    this.name = "ReviewsNotReadyError";
  }
}

async function store() {
  if (storageMode() === "supabase") return import("@/lib/supabase/reviews");
  return import("@/lib/sqlite/reviews");
}

export async function listApprovedReviews(productId: string): Promise<Review[]> {
  return (await store()).listApprovedReviews(productId);
}

export async function listReviews(): Promise<Review[]> {
  return (await store()).listReviews();
}

export async function countPendingReviews(): Promise<number> {
  return (await store()).countPendingReviews();
}

export async function createReview(input: ReviewInput): Promise<Review> {
  return (await store()).createReview(input);
}

export async function approveReview(id: string): Promise<boolean> {
  return (await store()).approveReview(id);
}

export async function removeReview(id: string): Promise<boolean> {
  return (await store()).removeReview(id);
}
