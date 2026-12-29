import type { Metadata } from "@puckeditor/core";

import {
  isDynamicSourceValue,
  type DynamicSources,
  type DynamicSourceValue,
} from "@/shared/lib/dynamic-sources";
import type { CollectionsPreviewMetadata } from "@/puck/collection-preview";
import type { DynamicPickerMetadata } from "@/puck/fields/dynamic-values/metadata";
import type { SiteRegionMetadata } from "@/puck/metadata";

import type { Gallery, TiptapContent } from "@/types";

/** The entity the editor canvas previews against. */
export type TemplateSample = {
  id: string;
  title: string;
};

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
 * Server snapshot a Page template's render passes through Puck metadata.
 *
 * The public render and the builder canvas both read the entity's TipTap body
 * from this bag, so the Post body block stays the only block that renders the
 * entity's rich text and neither path queries from the browser. The gallery
 * travels the same way for the gallery block, and the category context lets
 * collection blocks list the archive's category. The canvas also receives the
 * same sources map the public pass resolves against, plus the sample's
 * identity for the builder UI.
 */
export type TemplateMetadata = DynamicPickerMetadata & {
  template?: {
    body?: TiptapContent | null;
    gallery?: Gallery[];
    category?: TemplateCategoryContext | null;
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
