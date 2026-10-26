export type ReviewStatus = "pending" | "approved";

export type Review = {
  id: string;
  productId: string;
  productName: string;
  authorName: string;
  rating: number;
  body: string;
  status: ReviewStatus;
  createdAt: string;
  approvedAt: string | null;
};

export type PublicReview = {
  id: string;
  authorName: string;
  rating: number;
  body: string;
  dateLabel: string;
};

export type ReviewSummary = { count: number; average: number | null };

export function summarizeReviews(reviews: readonly { rating: number }[]): ReviewSummary {
  if (reviews.length === 0) return { count: 0, average: null };
  const total = reviews.reduce((sum, review) => sum + review.rating, 0);
  return { count: reviews.length, average: Math.round((total / reviews.length) * 10) / 10 };
}

export function formatReviewDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const shifted = new Date(date.getTime() + 60 * 60 * 1000);
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${shifted.getUTCDate()} ${months[shifted.getUTCMonth()]} ${shifted.getUTCFullYear()}`;
}

export function ratingLabel(rating: number): string {
  return rating === 1 ? "1 star out of 5" : `${rating} stars out of 5`;
}

export function toPublicReview(review: Review): PublicReview {
  return {
    id: review.id,
    authorName: review.authorName,
    rating: review.rating,
    body: review.body,
    dateLabel: formatReviewDate(review.approvedAt ?? review.createdAt),
  };
}
