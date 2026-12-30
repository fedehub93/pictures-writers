import { type ComponentConfig, type PuckComponent } from "@puckeditor/core";

import { AnimationField } from "@/puck/fields/animation";
import { decorationGroupField } from "@/puck/fields/decoration";
import { displayOnlyLayoutGroupField } from "@/puck/fields/layout";
import { sizeGroupField } from "@/puck/fields/size";
import { spacingGroupField } from "@/puck/fields/spacing";
import { createStylesField } from "@/puck/fields/styles";
import { typographyGroupField } from "@/puck/fields/typography";
import { readCollectionPreview } from "@/puck/collection-preview";
import { readTemplateCategoryContext } from "@/puck/template/metadata";

import { PRODUCTS_DEFAULT_PROPS } from "../defaults";
import { PRODUCTS_COLLECTION } from "./defaults";
import { ProductsContentField } from "./field";
import { renderProductsBlock } from "./render";
import type {
  LatestProduct,
  ProductsBlockProps,
  ProductsPreviewOptions,
} from "./types";

export type {
  LatestProduct,
  ProductsBlockProps,
  ProductsContent,
  ProductsPreviewOptions,
} from "./types";

/**
 * Canvas renderer for Products.
 *
 * The builder opens with a server snapshot of the same public query, carried
 * through Puck metadata. The editor path stays database-free and never fetches
 * from the browser; the public renderer in `./server.tsx` queries on the
 * server. Both paths call the same pure render.
 */
const ProductsEditorRender: PuckComponent<ProductsBlockProps> = ({
  puck,
  ...props
}) => {
  const preview = readCollectionPreview<
    LatestProduct,
    ProductsPreviewOptions
  >(puck.metadata, PRODUCTS_COLLECTION);
  const category = readTemplateCategoryContext(puck.metadata);
  const isOtherArchive = category !== null && category.kind !== "product";
  const categorySlugOverride =
    category?.kind === "product" ? category.slug : null;

  // The fragment keeps this component's return type an element even when the
  // render decides the collection has no cards; it adds no markup.
  return (
    <>
      {renderProductsBlock({
        ...props,
        items: isOtherArchive ? [] : preview.items,
        categorySlugOverride,
        editing: puck.isEditing,
        puck,
      })}
    </>
  );
};

export const Products: ComponentConfig<ProductsBlockProps> = {
  label: "Products",
  // The grid rendered by `ProductsUi` is the block root and receives
  // `puck.dragRef`; `inline` is Puck's only supported way to skip its wrapper.
  inline: true,
  fields: {
    content: ProductsContentField,
    styles: createStylesField({
      layout: displayOnlyLayoutGroupField,
      size: sizeGroupField,
      spacing: spacingGroupField,
      typography: typographyGroupField,
      decoration: decorationGroupField,
    }),
    animation: AnimationField,
  },
  defaultProps: PRODUCTS_DEFAULT_PROPS,
  render: ProductsEditorRender,
};
