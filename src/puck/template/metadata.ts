import type { Metadata } from "@puckeditor/core";

import {
  isDynamicSourceValue,
  type DynamicSources,
  type DynamicSourceValue,
} from "@/shared/lib/dynamic-sources";
import type { CollectionsPreviewMetadata } from "@/puck/collection-preview";
import type { DynamicPickerMetadata } from "@/puck/fields/dynamic-values/metadata";
import type { SiteRegionMetadata } from "@/puck/metadata";

import {
  PRODUCT_ACTION_ACQUISITION_MODES,
  PRODUCT_ACTION_TYPES,
  type ProductActionContext,
  type ProductActionForm,
} from "@/modules/shop/products/lib/product-actions";
import type { FormRootInstance } from "@/modules/forms/builder/types/core";

import type { Gallery, TiptapContent } from "@/types";

/** The entity the editor canvas previews against. */
export type TemplateSample = {
  id: string;
  title: string;
};

/**
 * The viewed post's categories, forwarded to the Widget sidebar block so a
 * widget-post filter set to "current category" matches the post being viewed.
 * Only a post detail template carries this context; other templates pass none.
 */
export type TemplatePostCategories = { category: { id: string } }[];

/** One taxonomy term of the viewed post, in the post's editorial order. */
export type TemplatePostTerm = {
  title: string;
  slug: string;
};

/** One author of the viewed post, in the post's editorial author order. */
export type TemplatePostAuthor = {
  firstName: string | null;
  lastName: string | null;
  bio: string | null;
  imageUrl: string | null;
};

/**
 * The viewed post's terms and authors for the post detail blocks. The public
 * template render builds it from the viewed post and the builder sample
 * snapshot from the sample post; non-post templates carry no post context.
 */
export type TemplatePostContext = {
  tags: TemplatePostTerm[];
  categories: TemplatePostTerm[];
  authors: TemplatePostAuthor[];
};

/**
 * Project a post's tags, editorial categories and editorial authors into the
 * metadata post context. The public template render and the builder sample
 * snapshot both call this so the two producers cannot drift on shape or
 * ordering.
 */
export function toTemplatePostContext(post: {
  tags: ReadonlyArray<{ title: string; slug: string }>;
  categories: ReadonlyArray<{
    category: { title: string; slug: string };
  }>;
  authors: ReadonlyArray<{
    sort?: number;
    user: {
      firstName: string | null;
      lastName: string | null;
      bio: string | null;
      imageUrl: string | null;
    };
  }>;
}): TemplatePostContext {
  return {
    tags: post.tags.map(({ title, slug }) => ({ title, slug })),
    categories: post.categories.map(({ category }) => ({
      title: category.title,
      slug: category.slug,
    })),
    authors: [...post.authors]
      .sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0))
      .map(({ user }) => ({
        firstName: user.firstName,
        lastName: user.lastName,
        bio: user.bio,
        imageUrl: user.imageUrl,
      })),
  };
}

/**
 * The category whose archive page is being rendered, when the page is an
 * archive. Collection blocks read it to list that category's entities instead
 * of their authored filter.
 */
export type TemplateCategoryContext = {
  kind: "post" | "product";
  slug: string;
  title: string;
};

/**
 * The viewed product's context for the Action button block. The public
 * template render resolves it from the same server-side product row the
 * hard-coded view uses; the builder sample snapshot builds the same bag for
 * the sample product. It never carries integration secrets, only the boolean
 * checkout availability.
 */
export type TemplateProductContext = ProductActionContext;

/**
 * Server snapshot a Page template's render passes through Puck metadata.
 *
 * The public render and the builder canvas both read the entity's TipTap body
 * from this bag, so the Post body block stays the only block that renders the
 * entity's rich text and neither path queries from the browser. The gallery
 * travels the same way for the gallery block, the category context lets
 * collection blocks list the archive's category, and the post categories let
 * the Widget sidebar block filter widget posts like the legacy sidebar, and
 * the post context feeds the Post terms block's tags and categories and the
 * Author box block's authors. The product context feeds the Action button's
 * applicability and legacy flows on
 * product detail templates. The canvas also receives the same sources map the
 * public pass resolves against, plus the sample's identity for the builder UI.
 */
export type TemplateMetadata = DynamicPickerMetadata & {
  template?: {
    body?: TiptapContent | null;
    gallery?: Gallery[];
    category?: TemplateCategoryContext | null;
    postCategories?: TemplatePostCategories | null;
    post?: TemplatePostContext | null;
    product?: TemplateProductContext | null;
    sources?: DynamicSources;
    sample?: TemplateSample | null;
  };
};

/** The full metadata bag a Page template builder page hands to Puck. */
export type TemplateCanvasMetadata = SiteRegionMetadata &
  TemplateMetadata &
  CollectionsPreviewMetadata;

/**
 * Read the entity body out of the metadata bag. Metadata is untyped, so a
 * malformed payload degrades to no body (the Post body block renders empty)
 * instead of throwing inside the canvas or the published page.
 */
export function readTemplateBody(
  metadata: Metadata | undefined,
): TiptapContent | null {
  const template = readTemplateBag(metadata);
  if (!template) return null;

  const body = template.body;

  if (typeof body === "string") return body;

  if (
    Array.isArray(body) &&
    body.every((node) => isRecord(node) && typeof node.type === "string")
  ) {
    return body as TiptapContent;
  }

  if (isRecord(body) && typeof body.type === "string") {
    return body as TiptapContent;
  }

  return null;
}

/**
 * Read the sample entity's sources map from Puck metadata. Entries that do
 * not match the serializable sources-map contract are dropped so a malformed
 * payload degrades to an empty vocabulary instead of throwing in the canvas.
 */
export function readTemplateSources(
  metadata: Metadata | undefined,
): DynamicSources {
  const template = readTemplateBag(metadata);
  if (!template || !isRecord(template.sources)) return {};

  const sources: Record<string, DynamicSourceValue> = {};

  for (const [key, value] of Object.entries(template.sources)) {
    if (isDynamicSourceValue(value)) sources[key] = value;
  }

  return sources;
}

/**
 * Read the entity gallery from Puck metadata in editorial order. Malformed
 * entries are dropped so a bad metadata bag degrades to an empty gallery
 * instead of throwing inside the canvas or the published page.
 */
export function readTemplateGallery(metadata: Metadata | undefined): Gallery[] {
  const template = readTemplateBag(metadata);
  if (!template || !Array.isArray(template.gallery)) return [];

  const gallery: Gallery[] = [];
  for (const entry of template.gallery) {
    if (!isRecord(entry)) continue;
    const { sort, media } = entry;
    if (typeof sort !== "number" || !isRecord(media)) continue;
    const { id, url, altText } = media;
    if (typeof id !== "string" || typeof url !== "string") continue;
    if (altText !== null && typeof altText !== "string") continue;
    gallery.push({ sort, media: { id, url, altText } });
  }

  return gallery.sort((a, b) => a.sort - b.sort);
}

/** Read the archive category context injected by the page or sample. */
export function readTemplateCategoryContext(
  metadata: Metadata | undefined,
): TemplateCategoryContext | null {
  const template = readTemplateBag(metadata);
  if (!template || !isRecord(template.category)) return null;

  const { kind, slug, title } = template.category;
  if (kind !== "post" && kind !== "product") return null;
  if (typeof slug !== "string" || !slug.trim()) return null;
  if (typeof title !== "string" || !title.trim()) return null;

  return { kind, slug, title };
}

/**
 * Read the viewed post's categories from Puck metadata. A malformed or absent
 * payload degrades to no post context, so the sidebar renders without a
 * current-post category filter instead of throwing.
 */
export function readTemplatePostCategories(
  metadata: Metadata | undefined,
): TemplatePostCategories | undefined {
  const template = readTemplateBag(metadata);
  if (!template || !Array.isArray(template.postCategories)) return undefined;

  const categories: TemplatePostCategories = [];
  for (const entry of template.postCategories) {
    if (
      !isRecord(entry) ||
      !isRecord(entry.category) ||
      typeof entry.category.id !== "string" ||
      !entry.category.id
    ) {
      continue;
    }
    categories.push({ category: { id: entry.category.id } });
  }

  return categories;
}

/**
 * Read the viewed post's terms from Puck metadata. A missing, partial or
 * malformed payload yields empty lists for the affected taxonomy (and drops
 * malformed terms) so the Post terms block renders its empty state instead of
 * throwing in the canvas or on the published page.
 */
export function readTemplatePostContext(
  metadata: Metadata | undefined,
): TemplatePostContext {
  const template = readTemplateBag(metadata);
  if (!template || !isRecord(template.post)) {
    return { tags: [], categories: [], authors: [] };
  }

  return {
    tags: readTemplatePostTerms(template.post.tags),
    categories: readTemplatePostTerms(template.post.categories),
    authors: readTemplatePostAuthors(template.post.authors),
  };
}

function readTemplatePostAuthors(value: unknown): TemplatePostAuthor[] {
  if (!Array.isArray(value)) return [];

  const authors: TemplatePostAuthor[] = [];
  for (const entry of value) {
    if (!isRecord(entry)) continue;
    const firstName = readNullablePostAuthorString(entry.firstName);
    const lastName = readNullablePostAuthorString(entry.lastName);
    const bio = readNullablePostAuthorString(entry.bio);
    const imageUrl = readNullablePostAuthorString(entry.imageUrl);
    if (
      firstName === undefined ||
      lastName === undefined ||
      bio === undefined ||
      imageUrl === undefined
    ) {
      continue;
    }
    if (
      firstName === null &&
      lastName === null &&
      bio === null &&
      imageUrl === null
    ) {
      continue;
    }
    authors.push({ firstName, lastName, bio, imageUrl });
  }

  return authors;
}

function readNullablePostAuthorString(
  value: unknown,
): string | null | undefined {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") return undefined;
  return value.trim() ? value : null;
}

function readTemplatePostTerms(value: unknown): TemplatePostTerm[] {
  if (!Array.isArray(value)) return [];

  const terms: TemplatePostTerm[] = [];
  for (const entry of value) {
    if (!isRecord(entry)) continue;
    const { title, slug } = entry;
    if (
      typeof title !== "string" ||
      !title.trim() ||
      typeof slug !== "string" ||
      !slug.trim()
    ) {
      continue;
    }
    terms.push({ title, slug });
  }

  return terms;
}

/**
 * Read the viewed product's Action button context from Puck metadata. The
 * whole bag is rejected when an essential field is malformed, so a bad canvas
 * snapshot degrades to no product context (the block renders no button
 * publicly and a marker in the canvas) instead of throwing.
 */
export function readTemplateProductContext(
  metadata: Metadata | undefined,
): TemplateProductContext | null {
  const template = readTemplateBag(metadata);
  if (!template || !isRecord(template.product)) return null;

  const product = template.product;
  const {
    id,
    rootId,
    slug,
    url,
    type,
    acquisitionMode,
    title,
    checkoutAvailable,
  } = product;

  if (
    typeof id !== "string" ||
    !id ||
    typeof slug !== "string" ||
    typeof url !== "string" ||
    !url ||
    typeof title !== "string" ||
    typeof checkoutAvailable !== "boolean" ||
    typeof type !== "string" ||
    !(PRODUCT_ACTION_TYPES as readonly string[]).includes(type) ||
    typeof acquisitionMode !== "string" ||
    !(PRODUCT_ACTION_ACQUISITION_MODES as readonly string[]).includes(
      acquisitionMode,
    )
  ) {
    return null;
  }

  const cover = readProductCover(product.cover);
  if (cover === undefined) return null;

  const form = readProductForm(product.form);
  if (form === undefined) return null;

  const siteName =
    typeof product.siteName === "string"
      ? product.siteName
      : product.siteName === null || product.siteName === undefined
        ? null
        : undefined;
  if (siteName === undefined) return null;

  return {
    id,
    rootId: typeof rootId === "string" && rootId ? rootId : id,
    slug,
    url,
    type: type as TemplateProductContext["type"],
    acquisitionMode:
      acquisitionMode as TemplateProductContext["acquisitionMode"],
    form,
    title,
    cover,
    checkoutAvailable,
    siteName,
  };
}

function readProductCover(
  value: unknown,
): TemplateProductContext["cover"] | undefined {
  if (value === null || value === undefined) return null;
  if (!isRecord(value)) return undefined;
  if (typeof value.url !== "string") return undefined;
  if (
    value.altText !== null &&
    value.altText !== undefined &&
    typeof value.altText !== "string"
  ) {
    return undefined;
  }

  return { url: value.url, altText: value.altText ?? null };
}

function readProductForm(
  value: unknown,
): ProductActionForm | null | undefined {
  if (value === null || value === undefined) return null;
  if (!isRecord(value) || typeof value.id !== "string" || !value.id) {
    return undefined;
  }

  const { content, gtmEventName } = value;
  let formContent: FormRootInstance | null = null;
  if (content !== null && content !== undefined) {
    if (!isRecord(content) || typeof content.type !== "string") {
      return undefined;
    }
    formContent = content as unknown as FormRootInstance;
  }

  if (
    gtmEventName !== null &&
    gtmEventName !== undefined &&
    typeof gtmEventName !== "string"
  ) {
    return undefined;
  }

  return {
    id: value.id,
    content: formContent,
    gtmEventName: gtmEventName ?? null,
  };
}

/** Read the sample entity's display identity from Puck metadata. */
export function readTemplateSample(
  metadata: Metadata | undefined,
): TemplateSample | null {
  const template = readTemplateBag(metadata);
  if (!template || !isRecord(template.sample)) return null;

  const { id, title } = template.sample;
  return typeof id === "string" && typeof title === "string"
    ? { id, title }
    : null;
}

function readTemplateBag(
  metadata: Metadata | undefined,
): Record<string, unknown> | null {
  const template = metadata?.template;
  return isRecord(template) ? template : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
