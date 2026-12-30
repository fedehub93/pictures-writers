import "server-only";

import { getSettings } from "@/data/settings";

import type { FormRootInstance } from "@/modules/forms/builder/types/core";
import {
  createProductActionContext,
  type ProductActionContext,
  type ProductActionContextInput,
} from "@/modules/shop/products/lib/product-actions";
import { isProductCheckoutAvailable } from "@/modules/shop/products/server/checkout-availability";
import type { GetPublishedProductBySlug } from "@/modules/shop/products/server/queries";

type ProductActionContextSource = Omit<
  ProductActionContextInput,
  "checkoutAvailable" | "siteName"
>;

/**
 * Resolve a product's Action button context with the Installation's site name
 * and the boolean Stripe checkout availability. Shared by the public template
 * render and the builder sample snapshot so both paths build the same
 * secret-free bag.
 */
export async function resolveProductActionContext(
  source: ProductActionContextSource,
): Promise<ProductActionContext> {
  const [settings, checkoutAvailable] = await Promise.all([
    getSettings(),
    isProductCheckoutAvailable(),
  ]);

  return createProductActionContext({
    ...source,
    checkoutAvailable,
    siteName: settings.siteName ?? null,
  });
}

/**
 * Resolve the Action button's product context for the public template render
 * from the same server-side product row the hard-coded product view reads.
 */
export async function buildPublishedProductActionContext(
  product: NonNullable<GetPublishedProductBySlug>,
): Promise<ProductActionContext> {
  return resolveProductActionContext({
    id: product.rootId ?? product.id,
    slug: product.slug,
    categorySlug: product.category?.slug ?? null,
    type: product.type,
    acquisitionMode: product.acquisitionMode,
    form: product.form
      ? {
          id: product.form.id,
          content: product.form.content as FormRootInstance | null,
          gtmEventName: product.form.gtmEventName,
        }
      : null,
    title: product.title,
    cover: product.imageCover
      ? {
          url: product.imageCover.url,
          altText: product.imageCover.altText,
        }
      : null,
  });
}
