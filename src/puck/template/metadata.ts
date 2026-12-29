import type { Metadata } from "@puckeditor/core";

import type { TiptapContent } from "@/types";

/**
 * Server snapshot a Page template's render passes through Puck metadata.
 *
 * The public render and the builder canvas both read the entity's TipTap body
 * from this bag, so the Post body block stays the only block that renders the
 * entity's rich text and neither path queries from the browser. The sample
 * entity's sources join this shape when the canvas preview lands.
 */
export type TemplateMetadata = Metadata & {
  template?: {
    body?: TiptapContent | null;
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
  const template = metadata?.template;

  if (!template || typeof template !== "object") return null;

  const body = (template as { body?: unknown }).body;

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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
