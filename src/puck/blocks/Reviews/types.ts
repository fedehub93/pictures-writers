import type { PublishedReview } from "@/modules/reviews/lib/published-reviews";

import type { DecorationProps } from "@/puck/fields/decoration";
import type { LayoutValue } from "@/puck/fields/layout";
import type { SizeProps } from "@/puck/fields/size";
import type { SpacingProps } from "@/puck/fields/spacing";
import type { TypographyProps } from "@/puck/fields/typography";
import type { Responsive } from "@/puck/utils/responsive";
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
  layout?: LayoutValue;
  size?: Responsive<SizeProps>;
  spacing?: Responsive<SpacingProps>;
  typography?: Responsive<TypographyProps>;
  decoration?: Responsive<DecorationProps>;
  styles?: PuckStyles;
};

export type { PublishedReview };
