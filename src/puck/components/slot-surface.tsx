import type { SlotComponent } from "@puckeditor/core";

import { InlineSmartLink } from "@/puck/fields/link/ui/inline-link";
import {
  getLinkHref,
  type LegacyLinkProps,
  type LinkProps,
} from "@/puck/fields/link/types";
import { DEFAULT_HTML_TAG, type HtmlTag } from "@/puck/lib/html-tag";
import type { BlockDragRef } from "@/puck/types";
import { cn } from "@/shared/lib/utils";

export type SlotSurfaceProps = {
  /** The block's slot, resolved by Puck from the `items`/`content` field. */
  Items: SlotComponent;
  /** Responsive custom properties for layout, size, spacing, typography and decoration. */
  styleVars: Record<string, string>;
  /** Authored display classes and editor-only visibility markers. */
  layoutClassName?: string;
  /** Closed-registry animation classes from `getAnimationClassName`. */
  animationClassName?: string;
  /** The block's CSS ID, if the author set one. */
  cssId?: string;
  /**
   * The element the slot surface resolves to. Puck's slot forwards `as` to the
   * element it renders, so the root tag changes without adding a wrapper and
   * the drag/selection ref stays on the same element.
   */
  rootTag?: HtmlTag;
  /**
   * The Container's whole-block destination. Only used when `rootTag` is `a`
   * and the link resolves to an href; the slot root then renders through the
   * shared Smart link anchor instead of a plain element.
   */
  link?: LinkProps | LegacyLinkProps;
  /** Editor-only: the anchor root cancels navigation while the canvas is open. */
  editing?: boolean;
  /** Editor-only: Puck's drag/selection ref, see {@link BlockDragRef}. */
  dragRef?: BlockDragRef;
};

/**
 * Root element shared by the blocks whose layout surface is their slot.
 *
 * The Container renders exactly this element: the slot *is* the block box, so
 * the authored layout variables, the size/spacing/typography/decoration classes
 * and Puck's selection node all live on it. The expression lives in one module
 * so the render path that draws the canvas and the one that publishes the page
 * cannot drift apart.
 *
 * The selection ref goes on the slot element because the block is `inline`:
 * Puck then skips its per-block wrapper `div` and hands the ref to the block.
 * Puck documents `inline` for rich-text nodes, so an upgrade has to be checked
 * against the narrow behaviour relied on here — skip the wrapper, hand over
 * `dragRef`, and keep forwarding a `ref` from the slot to its element.
 *
 * An anchor root reuses `InlineSmartLink` as the slot's `as` element: it stays
 * the same single element carrying every class, style variable, CSS ID,
 * animation and the drag ref, and the resolved link supplies the anchor
 * attributes. A missing or unresolved link falls back to the native `div`.
 */
export const SlotSurface = ({
  Items,
  styleVars,
  layoutClassName,
  animationClassName,
  cssId,
  rootTag = DEFAULT_HTML_TAG,
  link,
  editing,
  dragRef,
}: SlotSurfaceProps) => {
  const anchorLink =
    rootTag === "a" && link && getLinkHref(link) ? link : undefined;
  const resolvedTag =
    rootTag === "a" && !anchorLink ? DEFAULT_HTML_TAG : rootTag;
  const className = cn(
    "puck-layout puck-dim puck-typo puck-deco puck-block-root",
    layoutClassName,
    animationClassName,
  );

  if (anchorLink) {
    return (
      <Items
        as={InlineSmartLink}
        link={anchorLink}
        editing={editing}
        id={cssId}
        ref={dragRef}
        className={className}
        style={styleVars}
      />
    );
  }

  return (
    <Items
      as={resolvedTag}
      id={cssId}
      ref={dragRef}
      className={className}
      style={styleVars}
    />
  );
};
