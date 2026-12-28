import { Separator } from "@/shared/ui/separator";
import { cn } from "@/shared/lib/utils";
import type { BlockDragRef } from "@/puck/types";

export const SeparatorBlockUi = ({
  styleVars,
  decorationVars,
  layoutClassName,
  animationClassName,
  cssId,
  dragRef,
}: {
  styleVars: Record<string, string>;
  decorationVars: Record<string, string>;
  layoutClassName?: string;
  /** Closed-registry animation classes from `getAnimationClassName`. */
  animationClassName?: string;
  /** The block's CSS ID, if the author set one. */
  cssId?: string;
  /** Editor-only: Puck's selection ref, attached to the block root. */
  dragRef?: BlockDragRef;
}) => {
  return (
    // The authored box describes the block, so this element owns the size and
    // spacing variables and the editor's selection ref; the rule below only
    // fills it. No `w-full`/`min-w-full` here: they would override an authored
    // width through `min-width`.
    <div
      id={cssId}
      ref={dragRef}
      className={cn("puck-dim puck-block-root", layoutClassName, animationClassName)}
      style={styleVars}
    >
      {/* `height: 100%` follows the authored height; the 1px minimum is what the
          Radix rule used to provide on its own, so a document that stores no
          height keeps a visible line. The inner rule is the Decoration surface
          (ADR-0056): `puck-separator-line` keeps the theme border until a
          colour is authored. */}
      <Separator
        className="puck-deco puck-separator-line w-full"
        style={{
          height: "100%",
          minHeight: "1px",
          ...decorationVars,
        }}
      />
    </div>
  );
};
