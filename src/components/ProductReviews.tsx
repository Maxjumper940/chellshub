"use client";

import { startTransition, useActionState, useEffect, useState } from "react";
import { PenLine, Send } from "lucide-react";
import { submitReview } from "@/app/reviews/actions";
import { Glyph } from "@/components/Glyph";
import type { ActionResult } from "@/lib/action-result";
import { NETWORK_ERROR } from "@/lib/messages";
import { ratingLabel, type PublicReview, type ReviewSummary } from "@/lib/review-format";

type Loaded = { open: boolean; summary: ReviewSummary; reviews: PublicReview[] };

export function Stars({ rating }: { rating: number }) {
  const filled = Math.round(rating);
  return (
    <span className="stars" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((value) => (
        <span key={value} className={value <= filled ? "star is-on" : "star"}>
          {value <= filled ? "★" : "☆"}
        </span>
      ))}
    </span>
  );
}

function summaryText(summary: ReviewSummary): string {
  if (summary.count === 0 || summary.average === null) return "";
  const count = summary.count === 1 ? "1 review" : `${summary.count} reviews`;
  return `${summary.average} out of 5 · ${count}`;
}

export function ProductReviews({ productId, productName }: { productId: string; productName: string }) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [writing, setWriting] = useState(false);
  const [rating, setRating] = useState(0);
  const [clientMessage, setClientMessage] = useState<ActionResult | null>(null);
  const [state, submit, pending] = useActionState(submitReview, null);

  useEffect(() => {
    let cancelled = false;
    setLoaded(null);
    setLoadFailed(false);
    fetch(`/api/products/${encodeURIComponent(productId)}/reviews`, { cache: "no-store" })
      .then((response) => (response.ok ? (response.json() as Promise<Loaded>) : Promise.reject(new Error("load"))))
      .then((data) => {
        if (!cancelled) setLoaded(data);
      })
      .catch(() => {
        if (!cancelled) setLoadFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [productId]);

  const sent = state?.ok === true;
  const message = clientMessage ?? state;
  const headingId = `reviews-${productId}`;

  return (
    <section className="product-section" aria-labelledby={headingId}>
      <h3 id={headingId}>Reviews</h3>
      {loadFailed ? (
        <p className="hint">Reviews could not be loaded. Close this and open the product again.</p>
      ) : !loaded ? (
        <p className="hint" aria-live="polite">
          Loading reviews…
        </p>
      ) : (
        <>
          {loaded.summary.count > 0 && loaded.summary.average !== null ? (
            <p className="review-summary">
              <Stars rating={loaded.summary.average} />
              <span>{summaryText(loaded.summary)}</span>
            </p>
          ) : (
            <p className="hint">
              {loaded.open ? "No reviews yet. Be the first to tell others what you think." : "Reviews are not open yet."}
            </p>
          )}
          {loaded.reviews.length > 0 ? (
            <ul className="review-list">
              {loaded.reviews.map((review) => (
                <li key={review.id} className="review">
                  <p className="review-meta">
                    <Stars rating={review.rating} />
                    <span className="sr-only">{ratingLabel(review.rating)}</span>
                    <strong>{review.authorName}</strong>
                    {review.dateLabel ? <span className="review-date">{review.dateLabel}</span> : null}
                  </p>
                  <p className="review-body">{review.body}</p>
                </li>
              ))}
            </ul>
          ) : null}

          {loaded.open && sent ? (
            <p className="status" role="status">
              {state?.message}
            </p>
          ) : null}

          {loaded.open && !sent && !writing ? (
            <button type="button" className="button button-secondary button-wide" onClick={() => setWriting(true)}>
              <Glyph icon={PenLine} />
              Write a review
            </button>
          ) : null}

          {loaded.open && !sent && writing ? (
            <form
              className="review-form"
              onSubmit={(event) => {
                event.preventDefault();
                const formData = new FormData(event.currentTarget);
                if (!String(formData.get("name") ?? "").trim()) {
                  setClientMessage({ ok: false, message: "Type your name, up to 80 characters." });
                  return;
                }
                if (rating < 1) {
                  setClientMessage({ ok: false, message: "Choose from 1 to 5 stars." });
                  return;
                }
                if (String(formData.get("body") ?? "").trim().length < 2) {
                  setClientMessage({ ok: false, message: "Write a few words about the product, up to 600 characters." });
                  return;
                }
                setClientMessage(null);
                startTransition(() => {
                  void Promise.resolve(submit(formData)).catch(() =>
                    setClientMessage({ ok: false, message: NETWORK_ERROR }),
                  );
                });
              }}
            >
              <h4>Review {productName}</h4>
              <p className="hint">The shop reads every review before it shows here.</p>
              {message && !message.ok ? (
                <p className="alert" role="alert">
                  {message.message}
                </p>
              ) : null}
              <input type="hidden" name="productId" value={productId} />
              <input type="hidden" name="rating" value={rating || ""} />
              <label className="review-trap" aria-hidden="true">
                Website
                <input type="text" name="website" tabIndex={-1} autoComplete="off" />
              </label>
              <label className="field">
                Your name
                <input name="name" type="text" maxLength={80} autoComplete="given-name" required />
              </label>
              <fieldset className="star-picker">
                <legend>Your rating</legend>
                <div className="star-options">
                  {[1, 2, 3, 4, 5].map((value) => (
                    <label key={value} className={value <= rating ? "star-option is-on" : "star-option"}>
                      <input
                        type="radio"
                        name="rating-choice"
                        value={value}
                        checked={rating === value}
                        onChange={() => setRating(value)}
                      />
                      <span aria-hidden="true">★</span>
                      <span className="sr-only">{value === 1 ? "1 star" : `${value} stars`}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <label className="field">
                Your review
                <textarea name="body" maxLength={600} required placeholder="What did you like? How was the quality?" />
              </label>
              <div className="form-actions">
                <button className="button" type="submit" disabled={pending}>
                  <Glyph icon={Send} />
                  {pending ? "Sending…" : "Send review"}
                </button>
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() => {
                    setWriting(false);
                    setClientMessage(null);
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : null}
        </>
      )}
    </section>
  );
}
