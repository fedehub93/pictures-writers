import "server-only";

import type { PuckContext } from "@puckeditor/core";

import { getLatestPublishedProducts } from "@/modules/shop/products/server/queries";

import { readTemplateCategoryContext } from "@/puck/template/metadata";

import { renderProductsBlock } from "./render";
import type { ProductsBlockProps } from "./types";

type ProductsServerProps = ProductsBlockProps & {
  puck?: Pick<PuckContext, "dragRef" | "metadata">;
};

/**
 * Server renderer for Products.
 *
 * The published page queries the collection here, inside the server render, so
 * the block adds no public API and no browser fetch. On an archive template the
 * page's category context drives the listing, ignoring the authored category
 * filter.
 */
export const ProductsServer = async (props: ProductsServerProps) => {
  const category = readTemplateCategoryContext(props.puck?.metadata);
  const isOtherArchive = category !== null && category.kind !== "product";
  const categorySlugOverride =
    category?.kind === "product" ? category.slug : null;
  const items = isOtherArchive
    ? []
    : await getLatestPublishedProducts({
        limit: props.content?.limit,
        categorySlug: categorySlugOverride ?? props.content?.categorySlug,
      });

  return renderProductsBlock({
    ...props,
    items,
    categorySlugOverride,
    editing: false,
  });
};
