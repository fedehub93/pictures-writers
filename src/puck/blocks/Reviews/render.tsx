import type { ReactNode } from "react";

import type { PuckContext } from "@puckeditor/core";

import {
  normalizeReviewsColumns,
  normalizeReviewsLimit,
} from "@/modules/reviews/lib/published-reviews";

import {
  getDecorationVars,
  getSizeVars,
  getSpacingVars,
  getTypographyVars,
} from "@/puck/utils/get-style-vars";
import { getLayoutVars } from "@/puck/fields/layout/get-layout-vars";
import { getLayoutClassNames } from "@/puck/fields/layout/get-layout-classes";
import { getLayoutCssId } from "@/puck/lib/css-id";
import { getAnimationClassName } from "@/puck/utils/animation";
import { resolveStyleGroups } from "@/puck/utils/style-tree";
import {
  resolveDecorationStateStyle,
  resolveTypographyStateStyle,
} from "@/puck/utils/style-state";

import { REVIEWS_DEFAULT_CONTENT } from "./defaults";
import type { PublishedReview, ReviewsBlockProps, ReviewsContent } from "./types";
import { ReviewsUi } from "./ui/reviews";

export type ReviewsRenderProps = ReviewsBlockProps & {
  /** The candidate collection, already filtered and ordered by the query. */
  items: PublishedReview[];
  /** Editor-only: the canvas marks an empty collection instead of vanishing. */
  editing?: boolean;
  /** Puck's render context, present on both the canvas and the public page. */
  puck?: Pick<PuckContext, "dragRef">;
};

/**
 * The cards a block actually shows.
 *
 * Ordering and the published filter are the query's job (`date` newest first,
 * `status: true`). Applying only the authored limit here means the canvas and
 * the page cannot disagree on a tie-breaker: both receive the rows in the same
 * order.
 */
export function selectReviews(
  items: PublishedReview[],
  content: ReviewsContent | undefined,
): PublishedReview[] {
  return items.slice(0, normalizeReviewsLimit(content?.limit));
}

/**
 * Pure render shared by the editor canvas and the public server renderer.
 *
 * It imports no query and no editor field module, so both paths can call it
 * with the same item shape. An empty collection renders nothing publicly; the
 * shared block UI shows its empty marker only while editing.
 */
export const renderReviewsBlock = ({
  content,
  items,
  editing,
  puck,
  styles,
  animation,
}: ReviewsRenderProps): ReactNode => {
  const { layout, size, spacing, typography, decoration } =
    resolveStyleGroups(styles);
  const reviews = selectReviews(items, content);
  const show = {
    stars: content?.showStars ?? REVIEWS_DEFAULT_CONTENT.showStars,
    date: content?.showDate ?? REVIEWS_DEFAULT_CONTENT.showDate,
    verifiedPurchase:
      content?.showVerifiedPurchase ??
      REVIEWS_DEFAULT_CONTENT.showVerifiedPurchase,
  };

  const styleVars = {
    ...getLayoutVars(layout),
    ...getSizeVars(size),
    ...getSpacingVars(spacing),
    ...getTypographyVars(typography),
    ...getDecorationVars(decoration),
    ...resolveDecorationStateStyle(styles).vars,
    ...resolveTypographyStateStyle(styles).vars,
  };

  return (
    <ReviewsUi
      reviews={reviews}
      show={show}
      columns={normalizeReviewsColumns(content?.columns)}
      styleVars={styleVars}
      layoutClassName={getLayoutClassNames(layout, { editing })}
      animationClassName={getAnimationClassName(animation)}
      cssId={getLayoutCssId(layout)}
      editing={editing}
      dragRef={puck?.dragRef}
    />
  );
};
