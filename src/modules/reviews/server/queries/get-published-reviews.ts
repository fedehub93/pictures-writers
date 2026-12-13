import { db } from "@/shared/lib/db";

import {
  normalizeReviewsLimit,
  REVIEWS_PREVIEW_LIMIT,
  type PublishedReview,
} from "../../lib/published-reviews";

export type GetPublishedReviewsInput = {
  /** How many cards to return. Clamped by the collection rules. */
  limit?: number;
};

/**
 * The published reviews behind a Reviews block, newest first.
 *
 * Only rows with `status: true` are considered, so a review that was never
 * moderated cannot reach the block. The public render and the builder snapshot
 * call the same query; the snapshot simply reads the whole supported window.
 */
export const getPublishedReviews = async ({
  limit,
}: GetPublishedReviewsInput = {}): Promise<PublishedReview[]> => {
  return db.reviews.findMany({
    where: { status: true },
    select: {
      id: true,
      reviewerName: true,
      role: true,
      rating: true,
      comment: true,
      date: true,
      verifiedPurchase: true,
    },
    take: normalizeReviewsLimit(limit, REVIEWS_PREVIEW_LIMIT),
    orderBy: { date: "desc" },
  });
};

export type PublishedReviews = Awaited<ReturnType<typeof getPublishedReviews>>;
