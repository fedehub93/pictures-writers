import type { PublishedReview } from "@/modules/reviews/lib/published-reviews";

import type { PuckStyles } from "@/puck/utils/style-tree";

/** Authored settings of the Reviews collection. */
export type ReviewsContent = {
  /** How many cards to render. Clamped by the query and the render. */
  limit?: number;
  /** The card grid the block draws before any authored Layout value. */
  columns?: number;
  showStars?: boolean;
  showDate?: boolean;
  showVerifiedPurchase?: boolean;
};

export type ReviewsBlockProps = {
  content?: ReviewsContent;
  styles?: PuckStyles;
};

export type { PublishedReview };
