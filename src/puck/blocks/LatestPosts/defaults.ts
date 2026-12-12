import type {
  LatestPostsBlockProps,
  LatestPostsContent,
} from "./types";

/** The stable key of the builder preview in Puck metadata. */
export const LATEST_POSTS_COLLECTION = "latestPosts";

export const LATEST_POSTS_DEFAULT_LIMIT = 3;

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

export const LATEST_POSTS_DEFAULT_PROPS: LatestPostsBlockProps = {
  content: LATEST_POSTS_DEFAULT_CONTENT,
};
