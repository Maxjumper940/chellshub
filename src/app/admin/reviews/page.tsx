import type { Metadata } from "next";
import { ReviewsPanel } from "@/components/ReviewsPanel";
import { requireSection } from "@/lib/auth";
import { ReviewsNotReadyError, listReviews } from "@/lib/reviews";
import type { Review } from "@/lib/review-format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Reviews",
};

export default async function ReviewsPage() {
  const access = await requireSection("products");
  let reviews: Review[] = [];
  let ready = true;
  try {
    reviews = await listReviews();
  } catch (error) {
    if (!(error instanceof ReviewsNotReadyError)) throw error;
    ready = false;
  }

  return (
    <div className="console-page console-narrow">
      <h1>Reviews</h1>
      <p className="console-sub">
        Signed in as {access.email ?? access.username}. Customers write these on a product. A review shows in the shop
        only after you approve it.
      </p>
      {ready ? (
        <ReviewsPanel reviews={reviews} />
      ) : (
        <p className="notice">
          Reviews need the latest database update. Run <code>npm run db:setup</code> with your Supabase connection
          string, then open this page again. Until then, customers see “Reviews are not open yet.”
        </p>
      )}
    </div>
  );
}
