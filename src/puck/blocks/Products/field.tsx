"use client";
import "client-only";

import type { Field } from "@puckeditor/core";
import { ShoppingBagIcon } from "lucide-react";

import { normalizeProductsLimit } from "@/modules/shop/products/lib/latest-products";

import { PanelSelectTrigger } from "@/puck/components/panel-control";
import { PropHeader } from "@/puck/components/prop-header";
import { TextInput } from "@/puck/components/text-input";
import { readCollectionPreview } from "@/puck/collection-preview";
import { usePuckMetadata } from "@/puck/metadata-context";
import { readTemplateCategoryContext } from "@/puck/template/metadata";
import { withContentField } from "@/puck/utils/with-content-field";
import type { ContentFieldRenderProps } from "@/puck/utils/with-content-field";
import { Alert, AlertDescription } from "@/shared/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectValue,
} from "@/shared/ui/select";

import { PRODUCTS_COLLECTION, PRODUCTS_DEFAULT_CONTENT } from "./defaults";
import type {
  ProductsContent,
  ProductsPreviewOptions,
} from "./types";

const ALL_CATEGORIES = "all";

/**
 * The Products section.
 *
 * Limit and category filter are the whole authored content of the block, so
 * they share one accordion like the other collection blocks. The category list
 * arrives with the builder's server snapshot; this control does not query on
 * its own.
 */
export const ProductsContentField: Field<ProductsContent | undefined> =
  withContentField<ProductsContent>({
    label: "Products",
    icon: <ShoppingBagIcon className="size-4 text-muted-foreground" />,
    render: (props) => <ProductsSection {...props} />,
  });

function ProductsSection({
  value,
  update,
  reset,
}: ContentFieldRenderProps<ProductsContent>) {
  const metadata = usePuckMetadata();
  const preview = readCollectionPreview<unknown, ProductsPreviewOptions>(
    metadata,
    PRODUCTS_COLLECTION,
  );
  const categories = preview.options?.categories ?? [];
  const archiveCategory = readTemplateCategoryContext(metadata);
  const archiveFeedsProducts = archiveCategory?.kind === "product";

  return (
    <div className="grid grid-cols-1 gap-y-4 p-1">
      <div className="flex flex-col gap-y-1">
        <PropHeader
          name="limit"
          label="Products to show"
          isModified={
            value.limit !== undefined &&
            value.limit !== PRODUCTS_DEFAULT_CONTENT.limit
          }
          onReset={() => reset("limit")}
        />
        <TextInput
          name="limit"
          dynamic={false}
          value={String(value.limit ?? PRODUCTS_DEFAULT_CONTENT.limit)}
          placeholder={String(PRODUCTS_DEFAULT_CONTENT.limit)}
          onChange={(next) => {
            const parsed = Number.parseInt(next, 10);

            update(
              "limit",
              Number.isFinite(parsed)
                ? normalizeProductsLimit(parsed)
                : undefined,
            );
          }}
        />
      </div>

      <div className="flex flex-col gap-y-1">
        <PropHeader
          name="categorySlug"
          label="Category"
          isModified={value.categorySlug !== undefined && !archiveCategory}
          onReset={() => reset("categorySlug")}
        />
        {archiveCategory ? (
          <Alert>
            <AlertDescription>
              {archiveFeedsProducts
                ? `Listing driven by the page category: ${archiveCategory.title}.`
                : `Not shown on this archive: the page category "${archiveCategory.title}" does not feed product listings.`}
            </AlertDescription>
          </Alert>
        ) : (
          <Select
            value={value.categorySlug ?? ALL_CATEGORIES}
            onValueChange={(next) =>
              update(
                "categorySlug",
                next === ALL_CATEGORIES ? undefined : next,
              )
            }
          >
            <PanelSelectTrigger id="categorySlug" className="w-full">
              <SelectValue placeholder="All categories" />
            </PanelSelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_CATEGORIES}>All categories</SelectItem>
              {categories.map((category) => (
                <SelectItem key={category.id} value={category.slug}>
                  {category.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>
    </div>
  );
}
