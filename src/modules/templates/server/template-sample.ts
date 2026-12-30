import "server-only";

import { ProductType } from "@/generated/prisma";

import { db } from "@/shared/lib/db";
import type { DynamicSources } from "@/shared/lib/dynamic-sources";

import type { FormRootInstance } from "@/modules/forms/builder/types/core";
import {
  mediaAddressSelect,
  withMediaUrl,
} from "@/modules/media/lib/media-address";
import type { ProductActionContext } from "@/modules/shop/products/lib/product-actions";

import {
  toTemplatePostContext,
  type TemplateCategoryContext,
  type TemplatePostCategories,
  type TemplatePostContext,
  type TemplateSample,
} from "@/puck/template/metadata";
import type { Gallery, TiptapContent } from "@/types";

import { resolveProductActionContext } from "./product-action-context";

import {
  buildPostCategoryArchiveSources,
  buildPostDetailSources,
  buildProductCategoryArchiveSources,
  buildProductDetailSources,
} from "../lib/template-sources";
import { normalizePostBodyForAdBlocks } from "./normalize-post-body";
import type {
  TemplatePageTypeValue,
  TemplateProductType,
} from "../registry";

/**
 * The sample entity a template builder previews against, read server-side
 * when the builder opens (ADR-0059): the entity's sources map, its TipTap body
 * for the Post body block, its categories for the sidebar widget-post filter,
 * its tags, categories and authors for the post detail blocks, and the
 * published entities the builder lets the user pick from. Nothing
 * here is persisted — the URL carries the selection.
 */
export type TemplateEditorSample = {
  options: TemplateSample[];
  selected: TemplateSample | null;
  entitySources: DynamicSources;
  body: TiptapContent | null;
  /** The sample product's gallery in editorial order for the gallery block. */
  gallery: Gallery[];
  /** The sample category whose archive the canvas previews. */
  category: TemplateCategoryContext | null;
  /** The sample post's categories for the sidebar widget-post filter. */
  postCategories: TemplatePostCategories | null;
  /** The sample post's tags, categories and authors for the post detail blocks. */
  post: TemplatePostContext | null;
  /** The sample product's Action button context, when the sample is a product. */
  product: ProductActionContext | null;
  /** The sample product's type, so its metadata.* picker sources match. */
  productType: TemplateProductType | null;
};

const EMPTY_SAMPLE: TemplateEditorSample = {
  options: [],
  selected: null,
  entitySources: {},
  body: null,
  gallery: [],
  category: null,
  postCategories: null,
  post: null,
  product: null,
  productType: null,
};

/**
 * Read the sample entity for a page type. `requestedSampleId` comes from the
 * builder URL; an id that is not among the published entities of the page
 * type falls back to the default — the most recently published entity (the
 * most recent category for an archive).
 */
export async function loadTemplateSample(
  pageType: TemplatePageTypeValue,
  requestedSampleId?: string | null,
): Promise<TemplateEditorSample> {
  switch (pageType) {
    case "POST_DETAIL":
      return loadPostSample(requestedSampleId);
    case "PRODUCT_DETAIL":
      return loadProductSample(requestedSampleId);
    case "POST_CATEGORY_ARCHIVE":
      return loadPostCategorySample(requestedSampleId);
    case "PRODUCT_CATEGORY_ARCHIVE":
      return loadProductCategorySample(requestedSampleId);
  }
}

/** Pick the requested published option, or the first (most recent) one. */
function selectOption(
  options: TemplateSample[],
  requestedSampleId?: string | null,
): TemplateSample | null {
  if (options.length === 0) return null;

  return (
    options.find((option) => option.id === requestedSampleId) ?? options[0]!
  );
}

async function loadPostSample(
  requestedSampleId?: string | null,
): Promise<TemplateEditorSample> {
  const roots = await db.postRoot.findMany({
    where: { liveVersion: { isNot: null } },
    orderBy: [{ firstPublishedAt: "desc" }, { id: "asc" }],
    select: {
      id: true,
      liveVersion: { select: { title: true } },
    },
  });

  const options = roots.flatMap((root) =>
    root.liveVersion
      ? [{ id: root.id, title: root.liveVersion.title }]
      : [],
  );
  const selected = selectOption(options, requestedSampleId);
  if (!selected) return { ...EMPTY_SAMPLE, options };

  const root = await db.postRoot.findUnique({
    where: { id: selected.id },
    select: {
      id: true,
      slug: true,
      liveVersion: {
        select: {
          title: true,
          description: true,
          publishedAt: true,
          tiptapBodyData: true,
          imageCover: { select: { ...mediaAddressSelect, altText: true } },
          authors: {
            select: {
              sort: true,
              user: {
                select: {
                  firstName: true,
                  lastName: true,
                  bio: true,
                  imageUrl: true,
                },
              },
            },
            orderBy: { sort: "asc" },
          },
          categories: {
            select: {
              category: { select: { id: true, title: true, slug: true } },
            },
            orderBy: { sort: "asc" },
          },
          tags: { select: { id: true, title: true, slug: true } },
        },
      },
    },
  });

  const version = root?.liveVersion;
  if (!root || !version) return { ...EMPTY_SAMPLE, options };

  const body = (version.tiptapBodyData as TiptapContent | null) ?? null;
  const normalizedBody = await normalizePostBodyForAdBlocks({
    postRootId: root.id,
    categoryRootIds: version.categories.map(({ category }) => category.id),
    tagRootIds: version.tags.map(({ id }) => id),
    body,
  });

  return {
    options,
    selected,
    productType: null,
    product: null,
    gallery: [],
    category: null,
    postCategories: version.categories.map(({ category }) => ({
      category: { id: category.id },
    })),
    post: toTemplatePostContext(version),
    entitySources: buildPostDetailSources({
      slug: root.slug,
      title: version.title,
      description: version.description,
      publishedAt: version.publishedAt,
      authors: version.authors,
      categories: version.categories,
      tags: version.tags,
      imageCover: version.imageCover ? withMediaUrl(version.imageCover) : null,
    }),
    body: normalizedBody,
  };
}

async function loadProductSample(
  requestedSampleId?: string | null,
): Promise<TemplateEditorSample> {
  const roots = await db.productRoot.findMany({
    where: productSampleWhere,
    orderBy: [{ firstPublishedAt: "desc" }, { id: "asc" }],
    select: {
      id: true,
      liveVersion: { select: { title: true } },
    },
  });

  const options = roots.flatMap((root) =>
    root.liveVersion
      ? [{ id: root.id, title: root.liveVersion.title }]
      : [],
  );
  const selected = selectOption(options, requestedSampleId);
  if (!selected) return { ...EMPTY_SAMPLE, options };

  const root = await db.productRoot.findUnique({
    where: { id: selected.id },
    include: {
      liveVersion: {
        include: {
          category: { select: { title: true, slug: true } },
          imageCover: { select: { ...mediaAddressSelect, altText: true } },
          form: {
            select: { id: true, content: true, gtmEventName: true },
          },
          gallery: {
            select: {
              sort: true,
              media: {
                select: { ...mediaAddressSelect, id: true, altText: true },
              },
            },
            orderBy: { sort: "asc" },
          },
        },
      },
    },
  });

  const version = root?.liveVersion;
  if (!root || !version) return { ...EMPTY_SAMPLE, options };

  const gallery: Gallery[] = version.gallery.map(({ media, sort }) => ({
    sort,
    media: withMediaUrl(media),
  }));
  const cover = version.imageCover ? withMediaUrl(version.imageCover) : null;

  return {
    options,
    selected,
    productType: root.type,
    product: await resolveProductActionContext({
      id: root.id,
      slug: root.slug,
      categorySlug: version.category?.slug ?? null,
      type: root.type,
      acquisitionMode: version.acquisitionMode,
      form: version.form
        ? {
            id: version.form.id,
            content: version.form.content as FormRootInstance | null,
            gtmEventName: version.form.gtmEventName,
          }
        : null,
      title: version.title,
      cover: cover
        ? { url: cover.url, altText: cover.altText }
        : null,
    }),
    gallery,
    category: null,
    postCategories: null,
    post: null,
    entitySources: buildProductDetailSources({
      slug: root.slug,
      type: root.type,
      title: version.title,
      price: version.price,
      discountedPrice: version.discountedPrice,
      acquisitionMode: version.acquisitionMode,
      category: version.category,
      imageCover: cover,
      gallery,
      metadata: version.metadata,
    }),
    body: (version.tiptapDescription as TiptapContent | null) ?? null,
  };
}

const productSampleWhere = {
  type: { not: ProductType.AFFILIATE },
  liveVersion: { is: { category: { isNot: null } } },
} as const;

async function loadPostCategorySample(
  requestedSampleId?: string | null,
): Promise<TemplateEditorSample> {
  const categories = await loadCategoryRows("post");
  return buildCategorySample(
    categories,
    requestedSampleId,
    "post",
    buildPostCategoryArchiveSources,
  );
}

async function loadProductCategorySample(
  requestedSampleId?: string | null,
): Promise<TemplateEditorSample> {
  const categories = await loadCategoryRows("product");
  return buildCategorySample(
    categories,
    requestedSampleId,
    "product",
    buildProductCategoryArchiveSources,
  );
}

type CategorySampleRow = {
  id: string;
  title: string;
  slug: string;
  description: string | null;
};

function loadCategoryRows(
  kind: "post" | "product",
): Promise<CategorySampleRow[]> {
  const query = {
    orderBy: [{ createdAt: "desc" as const }, { id: "asc" as const }],
    select: { id: true, title: true, slug: true, description: true },
  };

  return kind === "post"
    ? db.category.findMany(query)
    : db.productCategory.findMany(query);
}

function buildCategorySample(
  categories: CategorySampleRow[],
  requestedSampleId: string | null | undefined,
  kind: TemplateCategoryContext["kind"],
  buildSources: (category: CategorySampleRow) => DynamicSources,
): TemplateEditorSample {
  const options = categories.map(({ id, title }) => ({ id, title }));
  const category =
    categories.find((candidate) => candidate.id === requestedSampleId) ??
    categories[0];
  if (!category) return { ...EMPTY_SAMPLE, options };

  return {
    options,
    selected: { id: category.id, title: category.title },
    entitySources: buildSources(category),
    body: null,
    gallery: [],
    category: { kind, slug: category.slug, title: category.title },
    postCategories: null,
    post: null,
    product: null,
    productType: null,
  };
}
