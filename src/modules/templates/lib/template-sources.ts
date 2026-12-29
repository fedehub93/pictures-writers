import {
  buildDynamicSourceValue,
  type AnyDynamicSourceDefinition,
} from "@/shared/lib/dynamic-source-definitions";
import type {
  DynamicImageValue,
  DynamicSources,
  DynamicSourceValue,
} from "@/shared/lib/dynamic-sources";

import {
  CATEGORY_ARCHIVE_DYNAMIC_SOURCES,
  POST_DETAIL_DYNAMIC_SOURCES,
  PRODUCT_DETAIL_DYNAMIC_SOURCES,
  getProductMetadataDynamicSourceDefinitions,
  type TemplateProductType,
} from "../registry";

/**
 * Pure builders for the entity half of a template's sources map. The settings
 * half comes from the shared settings builder; the hydrate pass and the canvas
 * both consume the merged map. Every entry is produced through its registry
 * definition, so the registry's formatter and escaper are the only ones used.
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

function put(
  sources: Record<string, DynamicSourceValue>,
  definition: AnyDynamicSourceDefinition,
  raw: unknown,
): void {
  sources[definition.key] = buildDynamicSourceValue(definition, raw);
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
  const sources: Record<string, DynamicSourceValue> = {};

  put(sources, POST_DETAIL_DYNAMIC_SOURCES.title, post.title);
  put(sources, POST_DETAIL_DYNAMIC_SOURCES.description, post.description);
  put(sources, POST_DETAIL_DYNAMIC_SOURCES.publishedAt, post.publishedAt);
  put(
    sources,
    POST_DETAIL_DYNAMIC_SOURCES.authorNames,
    post.authors.map(({ user }) => user),
  );
  put(
    sources,
    POST_DETAIL_DYNAMIC_SOURCES.categoryTitles,
    post.categories.map(({ category }) => category.title),
  );
  put(
    sources,
    POST_DETAIL_DYNAMIC_SOURCES.tagTitles,
    post.tags.map((tag) => tag.title),
  );
  put(
    sources,
    POST_DETAIL_DYNAMIC_SOURCES.cover,
    toImageValue(post.imageCover),
  );
  put(sources, POST_DETAIL_DYNAMIC_SOURCES.url, `/${post.slug}/`);

  return sources;
}

export type ProductDetailSourceInput = {
  slug: string;
  type: TemplateProductType;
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
  metadata: unknown;
};

export function buildProductDetailSources(
  product: ProductDetailSourceInput,
): DynamicSources {
  const gallery = [...product.gallery].sort((a, b) => a.sort - b.sort);
  const firstGalleryImage = gallery[0]?.media ?? null;
  const sources: Record<string, DynamicSourceValue> = {};

  put(sources, PRODUCT_DETAIL_DYNAMIC_SOURCES.title, product.title);
  put(sources, PRODUCT_DETAIL_DYNAMIC_SOURCES.price, product.price);
  put(
    sources,
    PRODUCT_DETAIL_DYNAMIC_SOURCES.discountedPrice,
    product.discountedPrice,
  );
  put(
    sources,
    PRODUCT_DETAIL_DYNAMIC_SOURCES.isFree,
    product.acquisitionMode,
  );
  put(
    sources,
    PRODUCT_DETAIL_DYNAMIC_SOURCES.categoryTitle,
    product.category?.title ?? null,
  );
  put(sources, PRODUCT_DETAIL_DYNAMIC_SOURCES.cover, toImageValue(product.imageCover));
  put(
    sources,
    PRODUCT_DETAIL_DYNAMIC_SOURCES.firstGalleryImage,
    toImageValue(firstGalleryImage),
  );
  put(
    sources,
    PRODUCT_DETAIL_DYNAMIC_SOURCES.url,
    product.category ? `/shop/${product.category.slug}/${product.slug}/` : null,
  );
  put(
    sources,
    PRODUCT_DETAIL_DYNAMIC_SOURCES.categoryUrl,
    product.category ? `/shop/${product.category.slug}/` : null,
  );

  for (const definition of getProductMetadataDynamicSourceDefinitions(
    product.type,
  )) {
    put(sources, definition, product.metadata);
  }

  return sources;
}

export type CategoryArchiveSourceInput = {
  title: string;
  description: string | null;
  slug: string;
};

export function buildPostCategoryArchiveSources(
  category: CategoryArchiveSourceInput,
): DynamicSources {
  return buildCategoryArchiveSources(category, `/blog/${category.slug}/`);
}

export function buildProductCategoryArchiveSources(
  category: CategoryArchiveSourceInput,
): DynamicSources {
  return buildCategoryArchiveSources(category, `/shop/${category.slug}/`);
}

function buildCategoryArchiveSources(
  category: CategoryArchiveSourceInput,
  url: string,
): DynamicSources {
  const sources: Record<string, DynamicSourceValue> = {};

  put(sources, CATEGORY_ARCHIVE_DYNAMIC_SOURCES.title, category.title);
  put(
    sources,
    CATEGORY_ARCHIVE_DYNAMIC_SOURCES.description,
    category.description,
  );
  put(sources, CATEGORY_ARCHIVE_DYNAMIC_SOURCES.url, url);

  return sources;
}
