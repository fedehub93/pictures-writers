import type { AnimationValue } from "@/puck/utils/animation";
import type { PuckStyles } from "@/puck/utils/style-tree";

/** The taxonomy the Post terms block lists from the viewed post. */
export type PostTermsTaxonomy = "tags" | "categories";

/**
 * The Post terms block's authored content: the taxonomy to list, the label
 * above the chips (an empty label hides the label row) and the legacy icon
 * toggle.
 */
export type PostTermsBlockProps = {
  taxonomy?: PostTermsTaxonomy;
  label?: string;
  showIcon?: boolean;
  styles?: PuckStyles;
  animation?: AnimationValue;
};
