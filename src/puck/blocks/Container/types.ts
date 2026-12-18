import type { Slot } from "@puckeditor/core";

import type { LinkProps } from "@/puck/fields/link/types";
import type { AnimationValue } from "@/puck/utils/animation";
import type { PuckStyles } from "@/puck/utils/style-tree";

export type ContainerBlockProps = {
  styles?: PuckStyles;
  animation?: AnimationValue;
  items: Slot;
  /**
   * Whole-block destination used when the Layout HTML tag is `a`.
   *
   * It is a standalone SmartLink, stored at the top level and resolved by the
   * same server-side recursive pass as every other SmartLink. Without a
   * resolvable href the Container keeps its native `div` root.
   */
  link?: LinkProps;
};
