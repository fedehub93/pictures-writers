import type { ReactNode } from "react";

import type { BlockDragRef } from "@/puck/types";
import { cn } from "@/shared/lib/utils";

export const TextBlockUi = ({
  text,
  styleVars,
  decorationClassName,
  layoutClassName,
  animationClassName,
  cssId,
  dragRef,
}: {
  text?: ReactNode;
  styleVars: Record<string, string>;
  decorationClassName?: string;
  layoutClassName?: string;
  /** Closed-registry animation classes from `getAnimationClassName`. */
  animationClassName?: string;
  /** The block's CSS ID, if the author set one. */
  cssId?: string;
  /** Editor-only: Puck's selection ref, attached to the block root. */
  dragRef?: BlockDragRef;
}) => {
  return (
    // A `div`, not a `p`: Puck's editor is itself a block-level `div`
    // and the authored content is a sequence of paragraphs, so a paragraph
    // root could not contain it. The rich text container supplies the
    // authored content's rhythm; the block's own typography is inherited.
    <div
      id={cssId}
      ref={dragRef}
      className={cn(
        "block puck-dim puck-typo puck-block-root puck-rich-text",
        decorationClassName,
        layoutClassName,
        animationClassName,
      )}
      style={styleVars}
    >
      {text}
    </div>
  );
};
