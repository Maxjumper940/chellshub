"use server";

import { headers } from "next/headers";
import type { ActionResult } from "@/lib/action-result";
import { getProduct } from "@/lib/products";
import { ReviewsNotReadyError, createReview } from "@/lib/reviews";
import { addressKeys, hit, overLimit } from "@/lib/throttle";
import { isUuid, parseRating, parseReviewBody, parseReviewName } from "@/lib/validate";

// Each review counts against the sender's address. Five reviews per 15 minutes is plenty for a real customer.
const REVIEWS_PER_WINDOW = 5;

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

  const keys = addressKeys(await headers(), "review");
  if (await overLimit([keys.ipKey], REVIEWS_PER_WINDOW, keys.globalKey, 40)) {
    return { ok: false, message: "You have sent several reviews already. Please wait 15 minutes, then try again." };
  }
  await hit([keys.ipKey, keys.globalKey]);

  try {
    if (!(await getProduct(productId))) {
      return { ok: false, message: "That product is no longer in the shop." };
    }
    await createReview({ productId, authorName, rating, body });
    return { ok: true, message: "Thank you. Your review will show here once the shop has read it." };
  } catch (error) {
    if (error instanceof ReviewsNotReadyError) {
      return { ok: false, message: "Reviews are not open yet. Please try again later." };
    }
    console.error("submitReview failed", error);
    return { ok: false, message: "Your review could not be sent. Please try again." };
  }
}
