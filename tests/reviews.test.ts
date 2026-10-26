import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, describe, test } from "node:test";
import { resetDbForTests } from "../src/lib/db.ts";
import { createProduct, getProduct, removeProduct, updateProduct } from "../src/lib/products.ts";
import { storePhoto } from "../src/lib/images.ts";
import { formatReviewDate, ratingLabel, summarizeReviews, toPublicReview } from "../src/lib/review-format.ts";
import {
  approveReview,
  countPendingReviews,
  createReview,
  listApprovedReviews,
  listReviews,
  removeReview,
} from "../src/lib/reviews.ts";
import { parseProductDescription, parseRating, parseReviewBody, parseReviewName } from "../src/lib/validate.ts";

const temp = fs.mkdtempSync(path.join(os.tmpdir(), "chellshub-reviews-"));
process.env.DATA_DIR = temp;

after(() => {
  resetDbForTests();
  fs.rmSync(temp, { recursive: true, force: true });
});

async function newProduct(name: string, description?: string) {
  const saved = await storePhoto(
    new File([Uint8Array.from([0xff, 0xd8, 0xff, 0xd9])], "item.jpg", { type: "image/jpeg" }),
  );
  if (!("file" in saved)) throw new Error(saved.error);
  return createProduct({ name, priceKobo: 150000, imageFile: saved.file, description });
}

describe("product descriptions", { concurrency: 1 }, () => {
  test("saves a description, keeps it on a price change, and clears it when asked", async () => {
    const product = await newProduct("Clay pot", "Hand made.\nHolds 2 litres.");
    assert.equal(product.description, "Hand made.\nHolds 2 litres.");

    const repriced = await updateProduct(product.id, { name: product.name, priceKobo: 200000 });
    assert.equal(repriced?.description, "Hand made.\nHolds 2 litres.");

    const cleared = await updateProduct(product.id, { name: product.name, priceKobo: 200000, description: "" });
    assert.equal(cleared?.description, "");

    const plain = await newProduct("Plain bowl");
    assert.equal((await getProduct(plain.id))?.description, "");
  });

  test("checks description length and control characters", () => {
    assert.equal(parseProductDescription("  Soft cotton.\r\n\r\n\r\n\r\nWash cold.  "), "Soft cotton.\n\nWash cold.");
    assert.equal(parseProductDescription(""), "");
    assert.equal(parseProductDescription("x".repeat(1000))?.length, 1000);
    assert.equal(parseProductDescription("x".repeat(1001)), null);
    assert.equal(parseProductDescription("bad\u0007bell"), null);
  });
});

describe("reviews", { concurrency: 1 }, () => {
  test("keeps a new review hidden until it is approved", async () => {
    const product = await newProduct("Shea soap");
    const review = await createReview({ productId: product.id, authorName: "Ada", rating: 5, body: "Lovely soap." });
    assert.equal(review.status, "pending");
    assert.equal(review.productName, "Shea soap");
    assert.deepEqual(await listApprovedReviews(product.id), []);
    assert.equal(await countPendingReviews(), 1);

    assert.equal(await approveReview(review.id), true);
    assert.equal(await approveReview(review.id), false);
    const shown = await listApprovedReviews(product.id);
    assert.equal(shown.length, 1);
    assert.equal(shown[0]?.authorName, "Ada");
    assert.ok(shown[0]?.approvedAt);
    assert.equal(await countPendingReviews(), 0);

    assert.equal(await removeReview(review.id), true);
    assert.equal(await removeReview(review.id), false);
    assert.deepEqual(await listApprovedReviews(product.id), []);
  });

  test("deletes a product's reviews with the product", async () => {
    const product = await newProduct("Raffia fan");
    await createReview({ productId: product.id, authorName: "Tunde", rating: 4, body: "Good fan." });
    assert.equal((await listReviews()).some((review) => review.productId === product.id), true);
    assert.equal(await removeProduct(product.id), true);
    assert.equal((await listReviews()).some((review) => review.productId === product.id), false);
  });

  test("summarises ratings and formats public reviews", () => {
    assert.deepEqual(summarizeReviews([]), { count: 0, average: null });
    assert.deepEqual(summarizeReviews([{ rating: 5 }, { rating: 4 }, { rating: 4 }]), { count: 3, average: 4.3 });
    assert.equal(formatReviewDate("2026-01-15T23:30:00.000Z"), "16 Jan 2026");
    assert.equal(formatReviewDate("not a date"), "");
    assert.equal(ratingLabel(1), "1 star out of 5");
    assert.equal(ratingLabel(4), "4 stars out of 5");
    const shown = toPublicReview({
      id: "r1",
      productId: "p1",
      productName: "Pot",
      authorName: "Ada",
      rating: 5,
      body: "Nice",
      status: "approved",
      createdAt: "2026-01-10T10:00:00.000Z",
      approvedAt: "2026-01-12T10:00:00.000Z",
    });
    assert.deepEqual(shown, { id: "r1", authorName: "Ada", rating: 5, body: "Nice", dateLabel: "12 Jan 2026" });
  });

  test("checks review fields", () => {
    assert.equal(parseReviewName("  Ada  Obi "), "Ada Obi");
    assert.equal(parseReviewName(""), null);
    assert.equal(parseRating("5"), 5);
    assert.equal(parseRating(" 1 "), 1);
    assert.equal(parseRating("0"), null);
    assert.equal(parseRating("6"), null);
    assert.equal(parseRating("4.5"), null);
    assert.equal(parseReviewBody("Great!\r\n\r\n\r\nWould buy again."), "Great!\n\nWould buy again.");
    assert.equal(parseReviewBody("x"), null);
    assert.equal(parseReviewBody("x".repeat(601)), null);
  });
});
