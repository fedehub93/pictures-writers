import type { Gallery } from "@/types";

import type { AnimationValue } from "@/puck/utils/animation";
import type { PuckStyles } from "@/puck/utils/style-tree";
import type { BlockDragRef } from "@/puck/types";

export type ProductGalleryBlockProps = {
  styles?: PuckStyles;
  animation?: AnimationValue;
};

export type ProductGalleryRenderProps = ProductGalleryBlockProps & {
  /** The viewed product's gallery, resolved before the block renders. */
  gallery: Gallery[];
  /** Editor-only: an absent gallery keeps a selectable empty marker. */
  editing?: boolean;
  /** Puck's render context, present on both the canvas and the public page. */
  puck?: {
    dragRef?: BlockDragRef;
  };
};
