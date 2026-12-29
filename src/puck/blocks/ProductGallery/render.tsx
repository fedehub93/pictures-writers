import type { ReactNode } from "react";

import {
  getDecorationVars,
  getSizeVars,
  getSpacingVars,
  getTypographyVars,
} from "@/puck/utils/get-style-vars";
import { getLayoutVars } from "@/puck/fields/layout/get-layout-vars";
import { getLayoutClassNames } from "@/puck/fields/layout/get-layout-classes";
import { getLayoutCssId } from "@/puck/lib/css-id";
import { getAnimationClassName } from "@/puck/utils/animation";
import { resolveStyleGroups } from "@/puck/utils/style-tree";
import {
  resolveDecorationStateStyle,
  resolveTypographyStateStyle,
} from "@/puck/utils/style-state";
import { ProductGallery } from "@/modules/shop/products/ui/public/product-gallery";
import { cn } from "@/shared/lib/utils";

import type { ProductGalleryRenderProps } from "./types";

/**
 * Pure render shared by the editor canvas and the public server block.
 *
 * It carries the authored styles, animation and CSS ID and delegates the
 * gallery itself to the same carousel the hard-coded product view uses,
 * ordered by the editorial `sort` column. An absent gallery renders nothing
 * publicly; the canvas keeps a selectable marker so the author can still
 * position and style the block.
 */
export const renderProductGalleryBlock = ({
  gallery,
  editing,
  puck,
  styles,
  animation,
}: ProductGalleryRenderProps): ReactNode => {
  const { layout, size, spacing, typography, decoration } =
    resolveStyleGroups(styles);
  const decorationVars = {
    ...getDecorationVars(decoration),
    ...resolveDecorationStateStyle(styles).vars,
  };
  const styleVars = {
    ...getLayoutVars(layout),
    ...getSizeVars(size),
    ...getSpacingVars(spacing),
    ...getTypographyVars(typography),
    ...resolveTypographyStateStyle(styles).vars,
    ...decorationVars,
  };
  const ordered = [...gallery].sort((a, b) => a.sort - b.sort);

  if (ordered.length === 0 && !editing) return null;

  return (
    <div
      id={getLayoutCssId(layout)}
      ref={puck?.dragRef}
      className={cn(
        "block puck-dim puck-typo puck-block-root",
        Object.keys(decorationVars).length > 0 ? "puck-deco" : undefined,
        getLayoutClassNames(layout, { editing }),
        getAnimationClassName(animation),
      )}
      style={styleVars}
    >
      {ordered.length > 0 ? (
        <ProductGallery gallery={ordered} />
      ) : (
        <p className="rounded-md border border-dashed border-border p-6 text-sm text-muted-foreground">
          Product gallery
        </p>
      )}
    </div>
  );
};
