import {
  dynamicImageSource,
  dynamicTextSource,
  dynamicUrlSource,
  escapeDynamicHtmlText,
  normalizeDynamicImage,
  normalizeDynamicUrl,
  type DynamicImageValue,
  type DynamicSourceCategory,
  type DynamicSourceEscaper,
  type DynamicSourceValue,
} from "@/shared/lib/dynamic-sources";

/**
 * The grouping the dynamic-value picker displays (ADR-0058/0059). Entity
 * sources carry their own context; settings are available on every page.
 */
export const DYNAMIC_SOURCE_GROUPS = [
  "Post",
  "Product",
  "Category",
  "Site",
] as const;

export type DynamicSourceGroup = (typeof DYNAMIC_SOURCE_GROUPS)[number];

/**
 * One Dynamic source the registry offers (ADR-0057/0059): its closed-grammar
 * key, its display label and context group, the compatibility category that
 * decides which fields offer it, the formatter fixed in the registry, and the
 * escaper used when the value lands in Content-field HTML.
 */
export type DynamicSourceDefinition<TValue = unknown, TFormatted = unknown> = {
  key: string;
  label: string;
  group: DynamicSourceGroup;
  category: DynamicSourceCategory;
  formatter: (value: TValue) => TFormatted;
  escaper: DynamicSourceEscaper;
};

/**
 * A definition with its value types erased for collections. Every concrete
 * definition is assignable because `never` accepts no input while covariant
 * outputs fit `unknown`; callers format through the specific definition they
 * hold, or through `buildDynamicSourceValue`.
 */
export type AnyDynamicSourceDefinition = DynamicSourceDefinition<never, unknown>;

/** Declare one source; the shared HTML escaper is the default. */
export function defineDynamicSource<TValue, TFormatted>(definition: {
  key: string;
  label: string;
  group: DynamicSourceGroup;
  category: DynamicSourceCategory;
  formatter: (value: TValue) => TFormatted;
  escaper?: DynamicSourceEscaper;
}): DynamicSourceDefinition<TValue, TFormatted> {
  return {
    ...definition,
    escaper: definition.escaper ?? escapeDynamicHtmlText,
  };
}

/**
 * Build one sources-map entry from a registry definition and the raw entity
 * value. This is the only place formatter and escaper meet the sources-map
 * builders, so the registry's formatting and escaping decisions are the ones
 * the published page and the canvas receive.
 */
export function buildDynamicSourceValue(
  definition: AnyDynamicSourceDefinition,
  raw: unknown,
): DynamicSourceValue {
  const format = definition.formatter as (value: unknown) => unknown;

  switch (definition.category) {
    case "text": {
      const formatted = format(raw);
      return dynamicTextSource(
        typeof formatted === "string" ? formatted : null,
        definition.escaper,
      );
    }
    case "url": {
      const formatted = format(raw);
      return dynamicUrlSource(
        typeof formatted === "string" ? formatted : null,
        definition.escaper,
      );
    }
    case "image": {
      const formatted = format(raw);
      return dynamicImageSource(
        isDynamicImageValue(formatted) || formatted === null
          ? formatted
          : null,
        definition.escaper,
      );
    }
  }
}

function isDynamicImageValue(value: unknown): value is DynamicImageValue {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    typeof (value as { src?: unknown }).src === "string"
  );
}

/** The validated URL formatter used by every url source. */
export function formatDynamicUrl(value: string | null | undefined): string | null {
  return normalizeDynamicUrl(value);
}

/** The validated image formatter used by every image source. */
export function formatDynamicImage(
  value: DynamicImageValue | null | undefined,
): DynamicImageValue | null {
  return normalizeDynamicImage(value);
}

