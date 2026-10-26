"use server";

import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/lib/action-result";
import { denyUnless } from "@/lib/auth";
import { ReviewsNotReadyError, approveReview, removeReview } from "@/lib/reviews";
import { isUuid } from "@/lib/validate";

function refreshReviews(): void {
  revalidatePath("/admin");
  revalidatePath("/admin/reviews");
}

function failure(error: unknown, action: string): ActionResult {
  if (error instanceof ReviewsNotReadyError) {
    return { ok: false, message: "Reviews need the latest database update. Run npm run db:setup, then try again." };
  }
  console.error(`${action} failed`, error);
  return { ok: false, message: "Something went wrong. Please try again." };
}

export async function approveReviewAction(id: string): Promise<ActionResult> {
  const denied = await denyUnless("products");
  if (denied) return denied;
  if (!isUuid(id)) return { ok: false, message: "That review could not be found." };
  try {
    const approved = await approveReview(id);
    if (!approved) return { ok: false, message: "That review was already approved or removed." };
    refreshReviews();
    return { ok: true, message: "Approved. The review shows on the product now." };
  } catch (error) {
    return failure(error, "approveReview");
  }
}

export async function deleteReviewAction(id: string): Promise<ActionResult> {
  const denied = await denyUnless("products");
  if (denied) return denied;
  if (!isUuid(id)) return { ok: false, message: "That review could not be found." };
  try {
    const removed = await removeReview(id);
    if (!removed) return { ok: false, message: "That review was already removed." };
    refreshReviews();
    return { ok: true, message: "Deleted. The review is gone." };
  } catch (error) {
    return failure(error, "deleteReview");
  }
}
