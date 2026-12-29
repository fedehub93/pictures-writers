import type { ReactNode } from "react";

import type { PuckContext } from "@puckeditor/core";

import { normalizeProductsLimit } from "@/modules/shop/products/lib/latest-products";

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

import { PRODUCTS_DEFAULT_CONTENT } from "./defaults";
import type {
  LatestProduct,
  ProductsBlockProps,
  ProductsContent,
} from "./types";
import { ProductsUi } from "./ui/products";

export type ProductsRenderProps = ProductsBlockProps & {
  /** The candidate collection; the render applies the filter and the limit. */
  items: LatestProduct[];
  /**
   * Archive pages drive the listing with their own category, ignoring the
   * authored filter.
   */
  categorySlugOverride?: string | null;
  /** Editor-only: the canvas marks an empty collection instead of vanishing. */
  editing?: boolean;
  /** Puck's render context, present on both the canvas and the public page. */
  puck?: Pick<PuckContext, "dragRef">;
};

/**
 * The cards a block actually shows: category filter, then the authored limit.
 *
 * Ordering is the query's job (`firstPublishedAt` newest first). Applying only
 * the filter and the limit here means the canvas and the page cannot disagree
 * on a tie-breaker: both receive the rows in the same order.
 */
export function selectProducts(
  items: LatestProduct[],
  content: ProductsContent | undefined,
  categorySlugOverride?: string | null,
): LatestProduct[] {
  const categorySlug =
    categorySlugOverride?.trim() || content?.categorySlug?.trim();

  const filtered = categorySlug
    ? items.filter((product) => product.category?.slug === categorySlug)
    : items;

  return filtered.slice(
    0,
    normalizeProductsLimit(content?.limit ?? PRODUCTS_DEFAULT_CONTENT.limit),
  );
}

/**
 * Pure render shared by the editor canvas and the public server renderer.
 *
 * It imports no query and no editor field module, so both paths can call it
 * with the same item shape. An empty collection renders nothing publicly; the
 * shared block UI shows its empty marker only while editing.
 */
export const renderProductsBlock = ({
  content,
  items,
  categorySlugOverride,
  editing,
  puck,
  styles,
  animation,
}: ProductsRenderProps): ReactNode => {
  const { layout, size, spacing, typography, decoration } =
    resolveStyleGroups(styles);
  const products = selectProducts(items, content, categorySlugOverride);

  const styleVars = {
    ...getLayoutVars(layout),
    ...getSizeVars(size),
    ...getSpacingVars(spacing),
    ...getTypographyVars(typography),
    ...getDecorationVars(decoration),
    ...resolveDecorationStateStyle(styles).vars,
    ...resolveTypographyStateStyle(styles).vars,
  };

  return (
    <ProductsUi
      products={products}
      styleVars={styleVars}
      layoutClassName={getLayoutClassNames(layout, { editing })}
      animationClassName={getAnimationClassName(animation)}
      cssId={getLayoutCssId(layout)}
      editing={editing}
      dragRef={puck?.dragRef}
    />
  );
};
