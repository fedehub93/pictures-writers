import type { Slot } from "@puckeditor/core";

import type { AnimationValue } from "@/puck/utils/animation";
import type { PuckStyles } from "@/puck/utils/style-tree";

export type ContainerBlockProps = {
  styles?: PuckStyles;
  animation?: AnimationValue;
  items: Slot;
};
