import {
  DYNAMIC_SOURCE_GROUPS,
  type AnyDynamicSourceDefinition,
  type DynamicSourceGroup,
} from "@/shared/lib/dynamic-source-definitions";
import type {
  DynamicSourceCategory,
  DynamicSources,
  DynamicSourceValue,
} from "@/shared/lib/dynamic-sources";

/**
 * One Dynamic source as the editor picker presents it: the registry definition
 * (key, label, context group, compatibility category) plus the formatted value
 * it resolves to against the entity the canvas is previewing.
 *
 * The catalog is plain data: it crosses the server → Puck metadata boundary
 * alongside the sources map, so the picker and the canvas share one snapshot
 * without the browser importing registry internals or querying the database.
 */
export type DynamicPickerSource = {
  key: string;
  label: string;
  group: DynamicSourceGroup;
  category: DynamicSourceCategory;
  /** The formatted sample value for text/url, or the image address. */
  preview: string;
};

/** The context order the picker lists source groups in. */
export const DYNAMIC_PICKER_GROUP_ORDER: readonly DynamicSourceGroup[] =
  DYNAMIC_SOURCE_GROUPS;

/**
 * Build the picker catalog from the same definitions and sources map a render
 * consumes. The catalog never invents a key: every row is a registry definition
 * whose value is looked up in the sources map (empty when the sample has none).
 */
export function buildDynamicPickerSources(
  definitions: readonly AnyDynamicSourceDefinition[],
  sources: DynamicSources,
): DynamicPickerSource[] {
  const catalog: DynamicPickerSource[] = [];
  const seen = new Set<string>();

  for (const definition of definitions) {
    if (seen.has(definition.key)) continue;
    seen.add(definition.key);

    const source = Object.prototype.hasOwnProperty.call(sources, definition.key)
      ? sources[definition.key]
      : undefined;

    catalog.push({
      key: definition.key,
      label: definition.label,
      group: definition.group,
      category: definition.category,
      preview: source ? sourcePreviewText(source) : "",
    });
  }

  return catalog;
}

/** The text the picker previews for one sources-map entry. */
export function sourcePreviewText(source: DynamicSourceValue): string {
  switch (source.category) {
    case "text":
      return source.value ?? "";
    case "url":
      return source.value ?? "";
    case "image":
      return source.value?.src ?? "";
  }
}

/** Sources of one compatibility category, in catalog order. */
export function sourcesForCategory(
  sources: readonly DynamicPickerSource[],
  category: DynamicSourceCategory,
): DynamicPickerSource[] {
  return sources.filter((source) => source.category === category);
}

/** Group count order for the picker: only groups that have compatible rows. */
export function groupPickerSources(
  sources: readonly DynamicPickerSource[],
): Array<{ group: DynamicSourceGroup; sources: DynamicPickerSource[] }> {
  const result: Array<{
    group: DynamicSourceGroup;
    sources: DynamicPickerSource[];
  }> = [];

  for (const group of DYNAMIC_PICKER_GROUP_ORDER) {
    const matching = sources.filter((source) => source.group === group);
    if (matching.length > 0) result.push({ group, sources: matching });
  }

  return result;
}
