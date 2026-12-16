import type { Slot } from "@puckeditor/core";

import type { PuckStyles } from "@/puck/utils/style-tree";

export type ContainerBlockProps = {
  styles?: PuckStyles;
  items: Slot;
};
