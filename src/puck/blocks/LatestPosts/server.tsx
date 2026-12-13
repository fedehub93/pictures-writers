import "server-only";

import type { PuckContext } from "@puckeditor/core";

import { getLatestPublishedPosts } from "@/modules/blog/posts/server/queries";

import { renderLatestPostsBlock } from "./render";
import type { LatestPostsBlockProps } from "./types";

type LatestPostsServerProps = LatestPostsBlockProps & {
  puck?: Pick<PuckContext, "dragRef">;
};

/**
 * Server renderer for LatestPosts.
 *
 * The published page queries the collection here, inside the server render, so
 * the block adds no public API and no browser fetch. The editor config in
 * `./index.tsx` stays database-free and receives the same item shape through
 * Puck metadata.
 */
export const LatestPostsServer = async (props: LatestPostsServerProps) => {
  const items = await getLatestPublishedPosts({
    limit: props.content?.limit,
    categorySlug: props.content?.categorySlug,
  });

  return renderLatestPostsBlock({ ...props, items, editing: false });
};
