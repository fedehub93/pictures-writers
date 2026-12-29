import { ProductType } from "@/generated/prisma";

import { db } from "@/shared/lib/db";
import {
  mediaAddressSelect,
  withMediaUrl,
} from "@/modules/media/lib/media-address";

import {
  normalizeProductsLimit,
  type LatestProduct,
} from "@/modules/shop/products/lib/latest-products";

/**
 * How many live products the builder snapshot carries.
 *
 * Larger than the block maximum so an optional category filter still has
 * matching rows in the snapshot after the client-side filter. The public render
 * always queries the exact set with the same limit, so the cap only affects the
 * canvas preview.
 */
export const PRODUCTS_PREVIEW_LIMIT = 24;

export type { LatestProduct };

export type GetLatestPublishedProductsInput = {
  limit?: number;
  /** Optional single shop category, by its public slug. */
  categorySlug?: string | null;
};

/**
 * The live products behind a Products block.
 *
 * Only non-affiliate roots with a live version that belongs to a category are
 * considered, so drafts, unpublished products and products without a public
 * address never reach the block. Ordering matches the other collection blocks:
 * newest first by the first publication of the root.
 */
export async function getLatestPublishedProducts({
  limit = 3,
  categorySlug,
}: GetLatestPublishedProductsInput = {}): Promise<LatestProduct[]> {
  const take = normalizeProductsLimit(limit, PRODUCTS_PREVIEW_LIMIT);
  const normalizedCategorySlug = categorySlug?.trim();

  const roots = await db.productRoot.findMany({
    where: {
      type: { not: ProductType.AFFILIATE },
      liveVersion: {
        is: {
          category: normalizedCategorySlug
            ? { is: { slug: normalizedCategorySlug } }
            : { isNot: null },
        },
      },
    },
    orderBy: [{ firstPublishedAt: "desc" }, { id: "asc" }],
    take,
    select: {
      id: true,
      slug: true,
      liveVersion: {
        select: {
          id: true,
          title: true,
          price: true,
          discountedPrice: true,
          metadata: true,
          category: { select: { title: true, slug: true } },
          imageCover: { select: { ...mediaAddressSelect, altText: true } },
        },
      },
    },
  });

  return roots.flatMap((root) => {
    const version = root.liveVersion;
    if (!version || !version.category) return [];

    const media = version.imageCover
      ? withMediaUrl(version.imageCover)
      : null;

    return [
      {
        id: version.id,
        rootId: root.id,
        slug: root.slug,
        title: version.title,
        category: version.category,
        imageCover: media
          ? { url: media.url, altText: media.altText }
          : null,
        price: version.price,
        discountedPrice: version.discountedPrice,
        metadata: version.metadata,
      },
    ];
  });
}
