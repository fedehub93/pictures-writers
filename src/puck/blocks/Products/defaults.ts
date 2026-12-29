import { PRODUCTS_DEFAULT_LIMIT } from "@/modules/shop/products/lib/latest-products";

import type { ProductsContent } from "./types";

/** The stable key of the builder preview in Puck metadata. */
export const PRODUCTS_COLLECTION = "products";

export const PRODUCTS_DEFAULT_CONTENT: Required<Pick<ProductsContent, "limit">> =
  {
    limit: PRODUCTS_DEFAULT_LIMIT,
  };
