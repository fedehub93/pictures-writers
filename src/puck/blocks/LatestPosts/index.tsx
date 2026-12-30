import { type ComponentConfig, type PuckComponent } from "@puckeditor/core";

import { AnimationField } from "@/puck/fields/animation";
import { decorationGroupField } from "@/puck/fields/decoration";
import { displayOnlyLayoutGroupField } from "@/puck/fields/layout";
import { sizeGroupField } from "@/puck/fields/size";
import { spacingGroupField } from "@/puck/fields/spacing";
import { createStylesField } from "@/puck/fields/styles";
import { typographyGroupField } from "@/puck/fields/typography";
import { readCollectionPreview } from "@/puck/collection-preview";
import { readTemplateCategoryContext } from "@/puck/template/metadata";

import { LATEST_POSTS_DEFAULT_PROPS } from "../defaults";
import { LATEST_POSTS_COLLECTION } from "./defaults";
import { LatestPostsContentField } from "./field";
import { renderLatestPostsBlock } from "./render";
import type {
  LatestPost,
  LatestPostsBlockProps,
  LatestPostsPreviewOptions,
} from "./types";

export type {
  LatestPost,
  LatestPostsBlockProps,
  LatestPostsContent,
  LatestPostsPreviewOptions,
} from "./types";

/**
 * Canvas renderer for LatestPosts.
 *
 * The builder opens with a server snapshot of the same public query, carried
 * through Puck metadata. The editor path stays database-free and never fetches
 * from the browser; the public renderer in `./server.tsx` queries on the
 * server. Both paths call the same pure render.
 */
const LatestPostsEditorRender: PuckComponent<LatestPostsBlockProps> = ({
  puck,
  ...props
}) => {
  const preview = readCollectionPreview<
    LatestPost,
    LatestPostsPreviewOptions
  >(puck.metadata, LATEST_POSTS_COLLECTION);
  const category = readTemplateCategoryContext(puck.metadata);
  const isOtherArchive = category !== null && category.kind !== "post";
  const categorySlugOverride =
    category?.kind === "post" ? category.slug : null;

  // The fragment keeps this component's return type an element even when the
  // render decides the collection has no cards; it adds no markup.
  return (
    <>
      {renderLatestPostsBlock({
        ...props,
        items: isOtherArchive ? [] : preview.items,
        categorySlugOverride,
        editing: puck.isEditing,
        puck,
      })}
    </>
  );
};

export const LatestPosts: ComponentConfig<LatestPostsBlockProps> = {
  label: "Latest posts",
  // The grid rendered by `LatestPostsUi` is the block root and receives
  // `puck.dragRef`; `inline` is Puck's only supported way to skip its wrapper.
  inline: true,
  fields: {
    content: LatestPostsContentField,
    styles: createStylesField({
      layout: displayOnlyLayoutGroupField,
      size: sizeGroupField,
      spacing: spacingGroupField,
      typography: typographyGroupField,
      decoration: decorationGroupField,
    }),
    animation: AnimationField,
  },
  defaultProps: LATEST_POSTS_DEFAULT_PROPS,
  render: LatestPostsEditorRender,
};
