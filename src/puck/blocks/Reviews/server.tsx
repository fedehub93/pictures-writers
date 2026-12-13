import "server-only";

import type { PuckContext } from "@puckeditor/core";

import { getPublishedReviews } from "@/modules/reviews/server/queries";

import { renderReviewsBlock } from "./render";
import type { ReviewsBlockProps } from "./types";

type ReviewsServerProps = ReviewsBlockProps & {
  puck?: Pick<PuckContext, "dragRef">;
};

/**
 * Server renderer for Reviews.
 *
 * The published page queries the collection here, inside the server render, so
 * the block adds no public API and no browser fetch. The editor config in
 * `./index.tsx` stays database-free and receives the same item shape through
 * Puck metadata.
 */
export const ReviewsServer = async (props: ReviewsServerProps) => {
  const items = await getPublishedReviews({ limit: props.content?.limit });

  return renderReviewsBlock({ ...props, items, editing: false });
};
