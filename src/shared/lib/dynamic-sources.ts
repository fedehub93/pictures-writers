import { isSafeImageSrc, isSafeLinkHref } from "@/shared/lib/safe-url";

/**
 * The closed vocabulary of dynamic values (ADR-0058): every Dynamic source
 * declares one compatibility category, which decides where the picker offers
 * it and how its value resolves.
 */
export const DYNAMIC_SOURCE_CATEGORIES = ["text", "image", "url"] as const;

export type DynamicSourceCategory = (typeof DYNAMIC_SOURCE_CATEGORIES)[number];

/**
 * The typed value of an image source: the fields the Image block consumes so
 * a whole-value image reference resolves to the block's own prop shape.
 */
export interface DynamicImageValue {
  src: string;
  alt?: string;
  width?: number;
  height?: number;
  blurDataURL?: string;
}

/**
 * One entry of the sources map the resolver consumes. The map is plain data:
 * it crosses the canvas's Puck metadata snapshot, so it cannot carry the
 * escaper function itself. `html` is the source's text after the escaper the
 * registry fixes for that source — the resolver substitutes it verbatim into
 * Content-field HTML text nodes.
 */
export type DynamicSourceValue =
  | { category: "text"; value: string | null; html: string }
  | { category: "url"; value: string | null; html: string }
  | { category: "image"; value: DynamicImageValue | null; html: string };

/** The sources available for one render, keyed by Dynamic source key. */
export type DynamicSources = Readonly<Record<string, DynamicSourceValue>>;

export type DynamicSourceEscaper = (text: string) => string;

const HTML_ESCAPE_PATTERN = /[&<>"']/g;

const HTML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

/**
 * Escape text substituted into a Content field's HTML text node. Entity
 * content is never interpolated raw: markup an entity wrote renders as text.
 * A source whose registry declaration needs a different rule supplies its own
 * escaper to the sources-map builder instead.
 */
export function escapeDynamicHtmlText(text: string): string {
  return text.replace(
    HTML_ESCAPE_PATTERN,
    (character) => HTML_ESCAPES[character] ?? character,
  );
}

/**
 * A whole-value dynamic value stored in an image field, next to the field's
 * authored ImageProps (which carry no discriminant of their own). The walk
 * replaces it with the source's image value, or leaves it empty so the Image
 * block's own empty state shows.
 */
export interface DynamicImageRef {
  kind: "dynamic";
  sourceKey: string;
}

/**
 * A whole-value dynamic value stored in a link target, next to the field's
 * authored SmartLink union. Like a SmartLink it keeps the link's label (a
 * composable text field) and target-window preference; resolution replaces it
 * with the resolved-link shape the blocks render.
 */
export interface DynamicLinkRef {
  type: "dynamic";
  sourceKey: string;
  label?: string;
  openInNewTab?: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isDynamicImageRef(value: unknown): value is DynamicImageRef {
  return (
    isRecord(value) &&
    value.kind === "dynamic" &&
    typeof value.sourceKey === "string"
  );
}

export function isDynamicLinkRef(value: unknown): value is DynamicLinkRef {
  return (
    isRecord(value) &&
    value.type === "dynamic" &&
    typeof value.sourceKey === "string"
  );
}

function isDynamicImageValue(value: unknown): value is DynamicImageValue {
  return isRecord(value) && typeof value.src === "string";
}

/** Runtime guard for one entry of the sources map. */
export function isDynamicSourceValue(
  value: unknown,
): value is DynamicSourceValue {
  if (!isRecord(value) || typeof value.html !== "string") return false;

  switch (value.category) {
    case "text":
    case "url":
      return value.value === null || typeof value.value === "string";
    case "image":
      return value.value === null || isDynamicImageValue(value.value);
    default:
      return false;
  }
}

/**
 * Build one sources-map entry; the map stays plain data by construction. The
 * escaper is the one the registry fixes for the source, applied once here to
 * the HTML form of its text.
 */
export function dynamicTextSource(
  value: string | null | undefined,
  escaper: DynamicSourceEscaper = escapeDynamicHtmlText,
): DynamicSourceValue {
  return {
    category: "text",
    value: value ?? null,
    html: escaper(value ?? ""),
  };
}

export function dynamicUrlSource(
  value: string | null | undefined,
  escaper: DynamicSourceEscaper = escapeDynamicHtmlText,
): DynamicSourceValue {
  return {
    category: "url",
    value: value ?? null,
    html: escaper(normalizeDynamicUrl(value) ?? ""),
  };
}

export function dynamicImageSource(
  value: DynamicImageValue | null | undefined,
  escaper: DynamicSourceEscaper = escapeDynamicHtmlText,
): DynamicSourceValue {
  return {
    category: "image",
    value: value ?? null,
    html: escaper(normalizeDynamicImage(value)?.src ?? ""),
  };
}

/**
 * Normalize a URL source to a safe href, or `null` when it is missing or uses
 * a scheme the site does not allow (the Smart-link / rich-text link rule).
 */
export function normalizeDynamicUrl(
  value: string | null | undefined,
): string | null {
  if (typeof value !== "string" || !isSafeLinkHref(value)) return null;
  return value.trim();
}

/**
 * Normalize an image source to the Image block's value shape and validate its
 * address. Unknown/extraneous fields are dropped; a missing or unsafe source
 * becomes `null`.
 */
export function normalizeDynamicImage(
  value: DynamicImageValue | null | undefined,
): DynamicImageValue | null {
  if (!value || typeof value !== "object") return null;
  if (!isSafeImageSrc(value.src)) return null;

  const result: DynamicImageValue = { src: value.src.trim() };

  if (typeof value.alt === "string") result.alt = value.alt;
  if (typeof value.width === "number" && Number.isFinite(value.width)) {
    result.width = value.width;
  }
  if (typeof value.height === "number" && Number.isFinite(value.height)) {
    result.height = value.height;
  }
  if (typeof value.blurDataURL === "string") {
    result.blurDataURL = value.blurDataURL;
  }

  return result;
}
