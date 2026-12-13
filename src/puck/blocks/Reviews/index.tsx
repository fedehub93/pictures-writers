import type { ComponentConfig, PuckComponent } from "@puckeditor/core";

import { DecorationField } from "@/puck/fields/decoration";
import { DisplayOnlyLayoutField } from "@/puck/fields/layout";
import { SizeField } from "@/puck/fields/size";
import { SpacingField } from "@/puck/fields/spacing";
import { TypographyField } from "@/puck/fields/typography";
import { readCollectionPreview } from "@/puck/collection-preview";

import { REVIEWS_DEFAULT_PROPS } from "../defaults";
import { REVIEWS_COLLECTION } from "./defaults";
import { ReviewsContentField } from "./field";
import { renderReviewsBlock } from "./render";
import type {
  PublishedReview,
  ReviewsBlockProps,
} from "./types";

export type {
  PublishedReview,
  ReviewsBlockProps,
  ReviewsContent,
} from "./types";

/**
 * Canvas renderer for Reviews.
 *
 * The builder opens with a server snapshot of the same public query, carried
 * through Puck metadata. The editor path stays database-free and never fetches
 * from the browser; the public renderer in `./server.tsx` queries on the
 * server. Both paths call the same pure render.
 */
const ReviewsEditorRender: PuckComponent<ReviewsBlockProps> = ({
  puck,
  ...props
}) => {
  const preview = readCollectionPreview<PublishedReview>(
    puck.metadata,
    REVIEWS_COLLECTION,
  );

  // The fragment keeps this component's return type an element even when the
  // render decides the collection has no cards; it adds no markup.
  return (
    <>
      {renderReviewsBlock({
        ...props,
        items: preview.items,
        editing: puck.isEditing,
        puck,
      })}
    </>
  );
};

export const Reviews: ComponentConfig<ReviewsBlockProps> = {
  // The grid rendered by `ReviewsUi` is the block root and receives
  // `puck.dragRef`; `inline` is Puck's only supported way to skip its wrapper.
  inline: true,
  fields: {
    content: ReviewsContentField,
    layout: DisplayOnlyLayoutField,
    size: SizeField,
    spacing: SpacingField,
    typography: TypographyField,
    decoration: DecorationField,
  },
  defaultProps: REVIEWS_DEFAULT_PROPS,
  render: ReviewsEditorRender,
};
