import { LATEST_POSTS_DEFAULT_LIMIT } from "@/modules/blog/posts/lib/latest-posts";

import type { LatestPostsContent } from "./types";

/** The stable key of the builder preview in Puck metadata. */
export const LATEST_POSTS_COLLECTION = "latestPosts";

/**
 * Default card visibility, matching the legacy latest-articles section: a
 * dropped block shows the full card until the author hides a part of it.
 */
export const LATEST_POSTS_DEFAULT_CONTENT: Required<
  Pick<
    LatestPostsContent,
    "limit" | "showImage" | "showDate" | "showAuthors" | "showCategories"
  >
> = {
  limit: LATEST_POSTS_DEFAULT_LIMIT,
  showImage: true,
  showDate: true,
  showAuthors: true,
  showCategories: true,
};
