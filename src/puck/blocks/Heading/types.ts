import type { ReactNode } from "react";

import type { AnimationValue } from "@/puck/utils/animation";
import type { PuckStyles } from "@/puck/utils/style-tree";

import type { HeadingLevel } from "./level";

export type HeadingProps = {
  text?: ReactNode;
  /**
   * The heading element the block emits.
   *
   * Semantics, not styling: it is not responsive, and the render validates it
   * against the closed `HEADING_LEVELS` list before producing a tag.
   */
  level?: HeadingLevel;
  styles?: PuckStyles;
  animation?: AnimationValue;
};
