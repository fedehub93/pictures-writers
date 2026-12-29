import type { LatestProduct } from "@/modules/shop/products/lib/latest-products";
import type { ProductCategoryOption } from "@/modules/shop/product-categories/lib/category-option";

import type { AnimationValue } from "@/puck/utils/animation";
import type { PuckStyles } from "@/puck/utils/style-tree";

/** Authored settings of the Products collection. */
export type ProductsContent = {
  /** How many cards to render. Clamped by the query and the render. */
  limit?: number;
  /** Optional single shop category, by slug. Empty means every category. */
  categorySlug?: string;
};

export type ProductsBlockProps = {
  content?: ProductsContent;
  styles?: PuckStyles;
  animation?: AnimationValue;
};

export type { LatestProduct };

/** Options the builder field needs, read from the same server snapshot. */
export type ProductsPreviewOptions = {
  categories: ProductCategoryOption[];
};
