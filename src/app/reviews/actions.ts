"use server";

import { headers } from "next/headers";
import type { ActionResult } from "@/lib/action-result";
import { getProduct } from "@/lib/products";
import { isRateLimited, recordFailure } from "@/lib/rate-limit";
import { ReviewsNotReadyError, createReview } from "@/lib/reviews";
import { storageMode } from "@/lib/supabase/env";
import { isUuid, parseRating, parseReviewBody, parseReviewName } from "@/lib/validate";

// Each review counts against the sender's address. Five reviews per 15 minutes is plenty for a real customer.
const REVIEWS_PER_WINDOW = 5;

async function reviewKeys(): Promise<string[]> {
  const headerList = await headers();
  const forwarded = headerList.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || headerList.get("x-real-ip") || "local";
  return [`review-ip:${ip}`];
}

async function tooManyReviews(keys: string[]): Promise<boolean> {
  if (storageMode() === "supabase") {
    const limit = await import("@/lib/supabase/rate-limit");
    return limit.supabaseIsRateLimited(keys, REVIEWS_PER_WINDOW);
  }
  return isRateLimited(keys, REVIEWS_PER_WINDOW);
}

async function countReview(keys: string[]): Promise<void> {
  if (storageMode() === "supabase") {
    const limit = await import("@/lib/supabase/rate-limit");
    await limit.supabaseRecordFailure(keys);
    return;
  }
  recordFailure(keys);
}

export async function submitReview(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  // A hidden field people never see. Bots that fill every field are told it worked.
  if (String(formData.get("website") ?? "").trim()) {
    return { ok: true, message: "Thank you. Your review will show here once the shop has read it." };
  }

  const productId = String(formData.get("productId") ?? "").trim();
  if (!isUuid(productId)) return { ok: false, message: "That product could not be found." };

  const authorName = parseReviewName(String(formData.get("name") ?? ""));
  if (!authorName) return { ok: false, message: "Type your name, up to 80 characters." };

  const rating = parseRating(String(formData.get("rating") ?? ""));
  if (rating === null) return { ok: false, message: "Choose from 1 to 5 stars." };

  const body = parseReviewBody(String(formData.get("body") ?? ""));
  if (!body) return { ok: false, message: "Write a few words about the product, up to 600 characters." };

  const keys = await reviewKeys();
  if (await tooManyReviews(keys)) {
    return { ok: false, message: "You have sent several reviews already. Please wait 15 minutes, then try again." };
  }

  try {
    if (!(await getProduct(productId))) {
      return { ok: false, message: "That product is no longer in the shop." };
    }
    await createReview({ productId, authorName, rating, body });
    await countReview(keys);
    return { ok: true, message: "Thank you. Your review will show here once the shop has read it." };
  } catch (error) {
    if (error instanceof ReviewsNotReadyError) {
      return { ok: false, message: "Reviews are not open yet. Please try again later." };
    }
    console.error("submitReview failed", error);
    return { ok: false, message: "Your review could not be sent. Please try again." };
  }
}
