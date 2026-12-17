import type { ReactNode } from "react";

import type { AnimationValue } from "@/puck/utils/animation";
import type { PuckStyles } from "@/puck/utils/style-tree";

export type TextBlockProps = {
  /**
   * Authored rich text HTML.
   *
   * The field is a `richtext` descriptor shared with the public render config:
   * the canvas mounts Puck's editor in place of the value, and the
   * published page resolves the same stored HTML with the same schema.
   */
  text?: ReactNode;
  styles?: PuckStyles;
  animation?: AnimationValue;
};
