import type { LatestPost } from "@/modules/blog/posts/lib/latest-posts";

import type { AnimationValue } from "@/puck/utils/animation";
import type { PuckStyles } from "@/puck/utils/style-tree";

/** Authored settings of the LatestPosts collection. */
export type LatestPostsContent = {
  /** How many cards to render. Clamped by the query and the render. */
  limit?: number;
  /** Optional single blog category, by slug. Empty means every category. */
  categorySlug?: string;
  showImage?: boolean;
  showDate?: boolean;
  showAuthors?: boolean;
  showCategories?: boolean;
};

export type LatestPostsBlockProps = {
  content?: LatestPostsContent;
  styles?: PuckStyles;
  animation?: AnimationValue;
};

export type { LatestPost };

/** Options the builder field needs, read from the same server snapshot. */
export type LatestPostsPreviewOptions = {
  categories: LatestPost["categories"];
};
