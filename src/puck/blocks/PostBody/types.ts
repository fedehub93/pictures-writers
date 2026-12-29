import type { ReactNode } from "react";

import type { TiptapContent } from "@/types";

import type { AnimationValue } from "@/puck/utils/animation";
import type { PuckStyles } from "@/puck/utils/style-tree";
import type { BlockDragRef } from "@/puck/types";

export type PostBodyBlockProps = {
  styles?: PuckStyles;
  animation?: AnimationValue;
};

export type PostBodyRenderProps = PostBodyBlockProps & {
  /** The viewed entity's TipTap body, resolved before the block renders. */
  body: TiptapContent | null;
  /**
   * How to render the body. The public server block injects the full renderer
   * (including the database-backed product card); the editor keeps the
   * client-safe renderer.
   */
  renderBody?: (body: TiptapContent) => ReactNode;
  /** Editor-only: an absent body keeps a selectable empty marker. */
  editing?: boolean;
  /** Puck's render context, present on both the canvas and the public page. */
  puck?: {
    dragRef?: BlockDragRef;
  };
};
