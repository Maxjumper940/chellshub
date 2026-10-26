"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Trash2 } from "lucide-react";
import { approveReviewAction, deleteReviewAction } from "@/app/admin/review-actions";
import { Glyph } from "@/components/Glyph";
import { Stars } from "@/components/ProductReviews";
import type { ActionResult } from "@/lib/action-result";
import { NETWORK_ERROR } from "@/lib/messages";
import { formatReviewDate, ratingLabel, type Review } from "@/lib/review-format";

export function ReviewsPanel({ reviews }: { reviews: Review[] }) {
  const router = useRouter();
  const waiting = reviews.filter((review) => review.status === "pending");
  const [view, setView] = useState<"pending" | "approved">("pending");
  const [message, setMessage] = useState<ActionResult | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [, startAction] = useTransition();
  const visible = reviews.filter((review) => review.status === view);

  function run(review: Review, action: (id: string) => Promise<ActionResult>) {
    setBusyId(review.id);
    setMessage(null);
    startAction(async () => {
      try {
        const result = await action(review.id);
        setMessage(result);
        if (result.ok) router.refresh();
      } catch {
        setMessage({ ok: false, message: NETWORK_ERROR });
      } finally {
        setBusyId(null);
      }
    });
  }

  return (
    <section aria-label="Reviews">
      <div className="shelf-filters">
        <button type="button" aria-pressed={view === "pending"} onClick={() => setView("pending")}>
          Waiting
          {waiting.length > 0 ? <span className="nav-badge">{waiting.length}</span> : null}
        </button>
        <button type="button" aria-pressed={view === "approved"} onClick={() => setView("approved")}>
          Shown in the shop
        </button>
      </div>
      {message ? (
        <p className={message.ok ? "status" : "alert"} role={message.ok ? "status" : "alert"}>
          {message.message}
        </p>
      ) : null}
      {visible.length === 0 ? (
        <p className="empty">
          {view === "pending"
            ? "No reviews are waiting. New ones from customers show up here."
            : "No reviews are shown yet. Approve one from Waiting."}
        </p>
      ) : (
        <ul className="order-list">
          {visible.map((review) => (
            <li key={review.id} className="order-card review-item">
              <p className="review-meta">
                <Stars rating={review.rating} />
                <span className="sr-only">{ratingLabel(review.rating)}</span>
                <strong>{review.authorName}</strong>
                <span className="review-date">{formatReviewDate(review.createdAt)}</span>
              </p>
              <p className="hint">On {review.productName || "a removed product"}</p>
              <p className="review-body">{review.body}</p>
              <div className="row-actions">
                {review.status === "pending" ? (
                  <button
                    type="button"
                    className="button"
                    disabled={busyId === review.id}
                    onClick={() => run(review, approveReviewAction)}
                  >
                    <Glyph icon={Check} size={16} />
                    Approve
                  </button>
                ) : null}
                <button
                  type="button"
                  className="button button-danger"
                  disabled={busyId === review.id}
                  onClick={() => {
                    if (!window.confirm(`Delete the review from ${review.authorName}? This cannot be undone.`)) return;
                    run(review, deleteReviewAction);
                  }}
                >
                  <Glyph icon={Trash2} size={16} />
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
