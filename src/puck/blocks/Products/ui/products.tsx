import type { BlockDragRef } from "@/puck/types";
import { cn } from "@/shared/lib/utils";

import type { LatestProduct } from "@/modules/shop/products/lib/latest-products";
import { ProductCard } from "@/modules/shop/products/ui/public/product-card";

/** The block's base collection surface, before any authored Layout value. */
const PRODUCTS_BASE_STYLE: Record<string, string> = {
  "--disp-d": "grid",
  "--gtc-d": "repeat(auto-fit, minmax(min(100%, 18rem), 1fr))",
  "--cgap-d": "2rem",
  "--rgap-d": "2rem",
};

export type ProductsUiProps = {
  products: LatestProduct[];
  styleVars: Record<string, string>;
  layoutClassName?: string;
  /** Closed-registry animation classes from `getAnimationClassName`. */
  animationClassName?: string;
  /** The block's CSS ID, if the author set one. */
  cssId?: string;
  /** Editor-only: an empty collection stays selectable in the canvas. */
  editing?: boolean;
  /** Editor-only: Puck's selection ref, attached to the block root. */
  dragRef?: BlockDragRef;
};

/**
 * The collection surface: a responsive product card grid that carries the
 * block's Layout, Size, Spacing, Typography, Decoration and CSS ID.
 */
export const ProductsUi = ({
  products,
  styleVars,
  layoutClassName,
  animationClassName,
  cssId,
  editing,
  dragRef,
}: ProductsUiProps) => {
  // An empty collection has no public output: no card, no apology copy and no
  // empty grid that would reserve space. The canvas keeps a selectable marker
  // so the author can still style and configure the block before writing.
  if (products.length === 0 && !editing) return null;

  return (
    <div
      id={cssId}
      ref={dragRef}
      className={cn(
        "puck-layout puck-dim puck-typo puck-deco puck-block-root",
        layoutClassName,
        animationClassName,
      )}
      style={{ ...PRODUCTS_BASE_STYLE, ...styleVars }}
    >
      {products.length === 0 ? (
        <p className="rounded-md border border-dashed border-border p-6 text-sm text-muted-foreground">
          No published products yet.
        </p>
      ) : (
        products.map((product) => (
          <ProductCard
            key={product.id}
            product={product}
            categorySlug={product.category?.slug ?? ""}
          />
        ))
      )}
    </div>
  );
};
