import { Icon } from "@/shared/ui/icon-picker";
import { cn } from "@/shared/lib/utils";

import type { IconProps } from "@/puck/fields/icon";
import type { BlockDragRef } from "@/puck/types";

export const IconBlockUi = ({
  icon,
  styleVars,
  layoutClassName,
  animationClassName,
  cssId,
  dragRef,
}: {
  icon?: IconProps;
  styleVars: Record<string, string>;
  layoutClassName?: string;
  /** Closed-registry animation classes from `getAnimationClassName`. */
  animationClassName?: string;
  /** The block's CSS ID, if the author set one. */
  cssId?: string;
  /** Editor-only: Puck's selection ref, attached to the block root. */
  dragRef?: BlockDragRef;
}) => {
  const className = cn(
    "puck-dim puck-typo puck-block-root",
    layoutClassName,
    animationClassName,
  );

  // The icon *is* the block: the ref goes on the rendered `<svg>`, which is the
  // box the parent lays out, not on a wrapper around it.
  if (!icon?.name) {
    return (
      <Icon
        id={cssId}
        ref={dragRef}
        name="circle-question-mark"
        strokeWidth={icon?.strokeWidth}
        className={className}
        style={styleVars}
      />
    );
  }

  return (
    <Icon
      id={cssId}
      ref={dragRef}
      name={icon.name}
      strokeWidth={icon.strokeWidth}
      className={className}
      style={styleVars}
    />
  );
};
