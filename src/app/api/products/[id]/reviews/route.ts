import { NextResponse } from "next/server";
import { summarizeReviews, toPublicReview } from "@/lib/review-format";
import { ReviewsNotReadyError, listApprovedReviews } from "@/lib/reviews";
import { isUuid } from "@/lib/validate";

export const dynamic = "force-dynamic";

// Approved reviews for one product. Pending reviews never leave the server.
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  try {
    const reviews = await listApprovedReviews(id);
    return NextResponse.json(
      { open: true, summary: summarizeReviews(reviews), reviews: reviews.map(toPublicReview) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof ReviewsNotReadyError) {
      return NextResponse.json({ open: false, summary: { count: 0, average: null }, reviews: [] });
    }
    console.error("listApprovedReviews failed", error);
    return NextResponse.json({ error: "Reviews could not be loaded." }, { status: 500 });
  }
}
