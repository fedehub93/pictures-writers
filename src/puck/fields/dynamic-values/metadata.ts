import type { Metadata } from "@puckeditor/core";

import {
  DYNAMIC_SOURCE_GROUPS,
  type DynamicSourceGroup,
} from "@/shared/lib/dynamic-source-definitions";
import type {
  DynamicPickerSource,
} from "@/shared/lib/dynamic-picker";
import {
  DYNAMIC_SOURCE_CATEGORIES,
  isDynamicSourceValue,
  type DynamicSourceCategory,
  type DynamicSources,
  type DynamicSourceValue,
} from "@/shared/lib/dynamic-sources";

export type DynamicPickerMetadata = Metadata & {
  dynamicValues?: {
    sources?: DynamicPickerSource[];
    /** The same values map the public pass resolves against, for canvas previews. */
    values?: DynamicSources;
  };
};

const GROUPS: ReadonlySet<string> = new Set(DYNAMIC_SOURCE_GROUPS);
const CATEGORIES: ReadonlySet<string> = new Set(DYNAMIC_SOURCE_CATEGORIES);

/**
 * Read the picker catalog out of Puck metadata.
 *
 * Metadata is an untyped bag, so malformed entries are dropped instead of
 * throwing inside the editor. A missing catalog simply hides the picker's
 * controls and leaves every existing field exactly as it was.
 */
export function readDynamicPickerSources(
  metadata: Metadata | undefined,
): DynamicPickerSource[] {
  const bag = metadata?.dynamicValues;
  if (!isRecord(bag) || !Array.isArray(bag.sources)) return [];

  const sources: DynamicPickerSource[] = [];

  for (const candidate of bag.sources) {
    if (!isRecord(candidate)) continue;

    const { key, label, group, category, preview } = candidate;
    if (
      typeof key !== "string" ||
      typeof label !== "string" ||
      typeof group !== "string" ||
      !GROUPS.has(group) ||
      typeof category !== "string" ||
      !CATEGORIES.has(category) ||
      typeof preview !== "string"
    ) {
      continue;
    }

    sources.push({
      key,
      label,
      group: group as DynamicSourceGroup,
      category: category as DynamicSourceCategory,
      preview,
    });
  }

  return sources;
}

/**
 * Read the serializable sources map carried for the canvas preview, validating
 * every entry at the metadata boundary. Malformed entries are dropped, so the
 * preview resolves only the same well-formed sources the public pass accepts.
 */
export function readDynamicPickerValues(
  metadata: Metadata | undefined,
): DynamicSources {
  const bag = metadata?.dynamicValues;
  if (!isRecord(bag) || !isRecord(bag.values)) return {};

  const sources: Record<string, DynamicSourceValue> = {};
  for (const [key, value] of Object.entries(bag.values)) {
    if (isDynamicSourceValue(value)) sources[key] = value;
  }
  return sources;
}

/** The catalog entry for one source key, if the page type offers it. */
export function findPickerSource(
  sources: readonly DynamicPickerSource[],
  key: string | null | undefined,
): DynamicPickerSource | undefined {
  if (!key) return undefined;
  return sources.find((source) => source.key === key);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
