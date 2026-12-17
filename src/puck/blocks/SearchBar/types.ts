import type { AnimationValue } from "@/puck/utils/animation";
import type { PuckStyles } from "@/puck/utils/style-tree";
import type { SearchBoxVariant } from "@/shared/components/search/types";

/** Authored content of the Search bar block, grouped in one editor section. */
export type SearchBarContent = {
  /** Placeholder shown inside the search input. */
  placeholder?: string;
  /** `inline` renders the input, `compact` renders an icon button + popover. */
  variant?: SearchBoxVariant;
};

export type SearchBarBlockProps = {
  content?: SearchBarContent;
  styles?: PuckStyles;
  animation?: AnimationValue;
};
