import type { Metadata } from "next";
import { notFound } from "next/navigation";

import {
  ProductDetailView,
  getProductMetadataBySlug,
  getPublishedProductBySlug,
  getPublishedProductsBuilding,
} from "@/modules/shop/products";

import { buildProductDetailSources } from "@/modules/templates/lib/template-sources";
import { buildPublishedProductActionContext } from "@/modules/templates/server/product-action-context";
import { renderTemplatePage } from "@/modules/templates/server/render-template";
import { resolveTemplate } from "@/modules/templates/server/resolve-template";
import { TemplateProductDetailJsonLd } from "@/modules/templates/server/template-structured-data";

export const revalidate = 86400;

export const dynamicParams = true;

export async function generateStaticParams() {
  const products = await getPublishedProductsBuilding();

  return [
    ...products
      .filter((p) => p.category)
      .map((p) => ({
        categorySlug: p.category?.slug,
        productSlug: p.slug,
      })),
  ];
}

export async function generateMetadata(
  props: PageProps<"/shop/[categorySlug]/[productSlug]">,
): Promise<Metadata | null> {
  const { productSlug } = await props.params;

  return await getProductMetadataBySlug(productSlug);
}

const Page = async (props: PageProps<"/shop/[categorySlug]/[productSlug]">) => {
  const { productSlug } = await props.params;

  const product = await getPublishedProductBySlug(productSlug);

  if (!product || !product.category) {
    return notFound();
  }

  const template = await resolveTemplate("PRODUCT_DETAIL", {
    productRootId: product.rootId,
  });
  if (template) {
    const productContext = await buildPublishedProductActionContext(product);

    return (
      <>
        <TemplateProductDetailJsonLd product={product} />
        {await renderTemplatePage({
          template,
          entitySources: buildProductDetailSources(product),
          body: product.tiptapDescription,
          gallery: product.gallery,
          product: productContext,
        })}
      </>
    );
  }

  return <ProductDetailView product={product} />;
};

export default Page;
