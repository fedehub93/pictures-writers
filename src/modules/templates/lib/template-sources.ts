import {
  dynamicImageSource,
  dynamicTextSource,
  dynamicUrlSource,
  type DynamicImageValue,
  type DynamicSources,
} from "@/shared/lib/dynamic-sources";

import { DYNAMIC_SOURCE_FORMATTERS } from "../registry";

/**
 * Pure builders for the entity half of a template's sources map. The settings
 * half comes from the shared settings builder; the hydrate pass receives both.
 * Structural inputs keep these builders usable against the public entity
 * queries without pulling a server module into the pure layer.
 */

type MediaSourceInput = {
  url: string;
  altText?: string | null;
};

function toImageValue(
  media: MediaSourceInput | null | undefined,
): DynamicImageValue | null {
  return media ? { src: media.url, alt: media.altText ?? undefined } : null;
}

export type PostDetailSourceInput = {
  slug: string;
  title: string;
  description: string | null;
  publishedAt: Date | null;
  authors: ReadonlyArray<{
    user: {
      firstName: string | null;
      lastName: string | null;
    };
  }>;
  categories: ReadonlyArray<{
    category: { title: string };
  }>;
  tags: ReadonlyArray<{ title: string }>;
  imageCover: MediaSourceInput | null;
};

export function buildPostDetailSources(
  post: PostDetailSourceInput,
): DynamicSources {
  return {
    "post.title": dynamicTextSource(post.title),
    "post.description": dynamicTextSource(post.description),
    "post.publishedAt": dynamicTextSource(
      DYNAMIC_SOURCE_FORMATTERS.localizedDate(post.publishedAt),
    ),
    "post.authorNames": dynamicTextSource(
      post.authors
        .map(({ user }) => `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim())
        .filter(Boolean)
        .join(", "),
    ),
    "post.categoryTitles": dynamicTextSource(
      post.categories.map(({ category }) => category.title).join(", "),
    ),
    "post.tagTitles": dynamicTextSource(
      post.tags.map((tag) => tag.title).join(", "),
    ),
    "post.cover": dynamicImageSource(toImageValue(post.imageCover)),
    "post.url": dynamicUrlSource(`/${post.slug}/`),
  };
}

export type ProductDetailSourceInput = {
  slug: string;
  title: string;
  price: number | null;
  discountedPrice: number | null;
  acquisitionMode: string;
  category: { title: string; slug: string } | null;
  imageCover: MediaSourceInput | null;
  gallery: ReadonlyArray<{
    media: MediaSourceInput;
    sort: number;
  }>;
};

export function buildProductDetailSources(
  product: ProductDetailSourceInput,
): DynamicSources {
  const gallery = [...product.gallery].sort((a, b) => a.sort - b.sort);
  const firstGalleryImage = gallery[0]?.media ?? null;

  return {
    "product.title": dynamicTextSource(product.title),
    "product.price": dynamicTextSource(
      DYNAMIC_SOURCE_FORMATTERS.price(product.price),
    ),
    "product.discountedPrice": dynamicTextSource(
      DYNAMIC_SOURCE_FORMATTERS.price(product.discountedPrice),
    ),
    "product.isFree": dynamicTextSource(
      product.acquisitionMode === "FREE" ? "Gratuito" : "",
    ),
    "product.categoryTitle": dynamicTextSource(product.category?.title),
    "product.cover": dynamicImageSource(toImageValue(product.imageCover)),
    "product.firstGalleryImage": dynamicImageSource(
      toImageValue(firstGalleryImage),
    ),
    "product.url": dynamicUrlSource(
      product.category
        ? `/shop/${product.category.slug}/${product.slug}/`
        : null,
    ),
    "product.categoryUrl": dynamicUrlSource(
      product.category ? `/shop/${product.category.slug}/` : null,
    ),
  };
}

export type CategoryArchiveSourceInput = {
  title: string;
  description: string | null;
  slug: string;
};

export function buildPostCategoryArchiveSources(
  category: CategoryArchiveSourceInput,
): DynamicSources {
  return {
    "category.title": dynamicTextSource(category.title),
    "category.description": dynamicTextSource(category.description),
    "category.url": dynamicUrlSource(`/blog/${category.slug}/`),
  };
}

export function buildProductCategoryArchiveSources(
  category: CategoryArchiveSourceInput,
): DynamicSources {
  return {
    "category.title": dynamicTextSource(category.title),
    "category.description": dynamicTextSource(category.description),
    "category.url": dynamicUrlSource(`/shop/${category.slug}/`),
  };
}
