import type { ReactNode } from "react";

import type { PuckContext } from "@puckeditor/core";

import {
  getDecorationVars,
  getSizeVars,
  getSpacingVars,
  getTypographyVars,
} from "@/puck/utils/get-style-vars";
import { getLayoutVars } from "@/puck/fields/layout/get-layout-vars";
import { getLayoutClassNames } from "@/puck/fields/layout/get-layout-classes";
import { getLayoutCssId } from "@/puck/lib/css-id";
import { normalizeLatestPostsLimit } from "@/modules/blog/posts/lib/latest-posts";

import { LATEST_POSTS_DEFAULT_CONTENT } from "./defaults";
import type {
  LatestPost,
  LatestPostsBlockProps,
  LatestPostsContent,
} from "./types";
import { LatestPostsUi } from "./ui/latest-posts";

export type LatestPostsRenderProps = LatestPostsBlockProps & {
  /** The candidate collection; the render applies the filter and the limit. */
  items: LatestPost[];
  /** Editor-only: the canvas marks an empty collection instead of vanishing. */
  editing?: boolean;
  /** Puck's render context, present on both the canvas and the public page. */
  puck?: Pick<PuckContext, "dragRef">;
};

function publishedTime(post: LatestPost): number {
  return new Date(post.publishedAt).getTime();
}

/**
 * The cards a block actually shows: category filter, newest first, then limit.
 *
 * The public query already returns this set, but applying the same rule here
 * keeps the builder snapshot honest — it carries a wider recent window so a
 * category filter still finds its rows — and guarantees the canvas and the page
 * make the same decisions from the same content value.
 */
export function selectLatestPosts(
  items: LatestPost[],
  content: LatestPostsContent | undefined,
): LatestPost[] {
  const categorySlug = content?.categorySlug?.trim();

  const filtered = categorySlug
    ? items.filter((post) =>
        post.categories.some((category) => category.slug === categorySlug),
      )
    : items;

  return [...filtered]
    .sort((a, b) => {
      const byDate = publishedTime(b) - publishedTime(a);
      if (byDate !== 0) return byDate;
      return a.slug.localeCompare(b.slug);
    })
    .slice(0, normalizeLatestPostsLimit(content?.limit));
}

/**
 * Pure render shared by the editor canvas and the public server renderer.
 *
 * It imports no query and no editor field module, so both paths can call it
 * with the same item shape. An empty collection renders nothing publicly; the
 * editor adds its own empty marker in `LatestPostsEditorRender`.
 */
export const renderLatestPostsBlock = ({
  content,
  layout,
  size,
  spacing,
  typography,
  decoration,
  items,
  editing,
  puck,
}: LatestPostsRenderProps): ReactNode => {
  const posts = selectLatestPosts(items, content);
  const show = {
    image: content?.showImage ?? LATEST_POSTS_DEFAULT_CONTENT.showImage,
    date: content?.showDate ?? LATEST_POSTS_DEFAULT_CONTENT.showDate,
    authors: content?.showAuthors ?? LATEST_POSTS_DEFAULT_CONTENT.showAuthors,
    categories:
      content?.showCategories ?? LATEST_POSTS_DEFAULT_CONTENT.showCategories,
  };

  const styleVars = {
    ...getLayoutVars(layout),
    ...getSizeVars(size),
    ...getSpacingVars(spacing),
    ...getTypographyVars(typography),
    ...getDecorationVars(decoration),
  };

  return (
    <LatestPostsUi
      posts={posts}
      show={show}
      styleVars={styleVars}
      layoutClassName={getLayoutClassNames(layout, {
        editing,
      })}
      cssId={getLayoutCssId(layout)}
      editing={editing}
      dragRef={puck?.dragRef}
    />
  );
};
