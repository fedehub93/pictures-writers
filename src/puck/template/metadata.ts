import type { Metadata } from "@puckeditor/core";

import {
  isDynamicSourceValue,
  type DynamicSources,
  type DynamicSourceValue,
} from "@/shared/lib/dynamic-sources";
import type { DynamicPickerMetadata } from "@/puck/fields/dynamic-values/metadata";

import type { TiptapContent } from "@/types";

/** The entity the editor canvas previews against. */
export type TemplateSample = {
  id: string;
  title: string;
};

/**
 * Server snapshot a Page template's render passes through Puck metadata.
 *
 * The public render and the builder canvas both read the entity's TipTap body
 * from this bag, so the Post body block stays the only block that renders the
 * entity's rich text and neither path queries from the browser. The canvas
 * also receives the same sources map the public pass resolves against, plus
 * the sample's identity for the builder UI.
 */
export type TemplateMetadata = DynamicPickerMetadata & {
  template?: {
    body?: TiptapContent | null;
    sources?: DynamicSources;
    sample?: TemplateSample | null;
  };
};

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
