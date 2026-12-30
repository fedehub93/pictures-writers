import type { AnimationValue } from "@/puck/utils/animation";
import type { PuckStyles } from "@/puck/utils/style-tree";

/** The layout of each author entry in the Author box block. */
export type AuthorBoxLayout = "avatar-left" | "avatar-top";

/**
 * The Author box block's authored content: the optional heading override
 * (empty leaves the automatic singular/plural heading), the avatar and
 * biography toggles, and the entry layout.
 */
export type AuthorBoxBlockProps = {
  label?: string;
  showAvatar?: boolean;
  showBio?: boolean;
  avatarLayout?: AuthorBoxLayout;
  styles?: PuckStyles;
  animation?: AnimationValue;
};
