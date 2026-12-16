import type { LatestPost } from "@/modules/blog/posts/lib/latest-posts";

import type { DecorationProps } from "@/puck/fields/decoration";
import type { LayoutValue } from "@/puck/fields/layout";
import type { SizeProps } from "@/puck/fields/size";
import type { SpacingProps } from "@/puck/fields/spacing";
import type { TypographyProps } from "@/puck/fields/typography";
import type { Responsive } from "@/puck/utils/responsive";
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
  layout?: LayoutValue;
  size?: Responsive<SizeProps>;
  spacing?: Responsive<SpacingProps>;
  typography?: Responsive<TypographyProps>;
  decoration?: Responsive<DecorationProps>;
  styles?: PuckStyles;
};

export type { LatestPost };

/** Options the builder field needs, read from the same server snapshot. */
export type LatestPostsPreviewOptions = {
  categories: LatestPost["categories"];
};
