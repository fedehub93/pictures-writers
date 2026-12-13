import {
  REVIEWS_DEFAULT_COLUMNS,
  REVIEWS_DEFAULT_LIMIT,
} from "@/modules/reviews/lib/published-reviews";

import type { ReviewsContent } from "./types";

/** The stable key of the builder preview in Puck metadata. */
export const REVIEWS_COLLECTION = "reviews";

/**
 * Default card presentation, matching the legacy testimonials section: a
 * dropped block shows the whole card and a two-column grid until the author
 * changes the choice.
 */
export const REVIEWS_DEFAULT_CONTENT: Required<ReviewsContent> = {
  limit: REVIEWS_DEFAULT_LIMIT,
  columns: REVIEWS_DEFAULT_COLUMNS,
  showStars: true,
  showDate: true,
  showVerifiedPurchase: true,
};
