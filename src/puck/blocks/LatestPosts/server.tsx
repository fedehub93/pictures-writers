import "server-only";

import type { PuckContext } from "@puckeditor/core";

import { getLatestPublishedPosts } from "@/modules/blog/posts/server/queries";

import { readTemplateCategoryContext } from "@/puck/template/metadata";

import { renderLatestPostsBlock } from "./render";
import type { LatestPostsBlockProps } from "./types";

type LatestPostsServerProps = LatestPostsBlockProps & {
  puck?: Pick<PuckContext, "dragRef" | "metadata">;
};

/**
 * Server renderer for LatestPosts.
 *
 * The published page queries the collection here, inside the server render, so
 * the block adds no public API and no browser fetch. The editor config in
 * `./index.tsx` stays database-free and receives the same item shape through
 * Puck metadata. On an archive template the page's category context drives the
 * listing, ignoring the authored category filter.
 */
export const LatestPostsServer = async (props: LatestPostsServerProps) => {
  const category = readTemplateCategoryContext(props.puck?.metadata);
  const isOtherArchive = category !== null && category.kind !== "post";
  const categorySlugOverride =
    category?.kind === "post" ? category.slug : null;
  const items = isOtherArchive
    ? []
    : await getLatestPublishedPosts({
        limit: props.content?.limit,
        categorySlug: categorySlugOverride ?? props.content?.categorySlug,
      });

  return renderLatestPostsBlock({
    ...props,
    items,
    categorySlugOverride,
    editing: false,
  });
};
