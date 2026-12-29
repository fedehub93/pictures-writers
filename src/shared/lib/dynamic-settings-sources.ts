import {
  formatDynamicImage,
  formatDynamicUrl,
  buildDynamicSourceValue,
  defineDynamicSource,
  type AnyDynamicSourceDefinition,
  type DynamicSourceDefinition,
} from "@/shared/lib/dynamic-source-definitions";
import { formatTextValue } from "@/shared/lib/dynamic-formatters";
import {
  buildDynamicPickerSources,
  type DynamicPickerSource,
} from "@/shared/lib/dynamic-picker";
import type {
  DynamicSources,
  DynamicSourceValue,
} from "@/shared/lib/dynamic-sources";

/**
 * The Installation fields the settings Dynamic sources read. Structural so the
 * pure builder can be shared by the pages module (settings-only pass) and the
 * templates module (entity + settings pass) without importing Prisma types.
 */
export type SettingsDynamicSourceInput = {
  siteName?: string | null;
  siteUrl?: string | null;
  logoUrl?: string | null;
  contactEmail?: string | null;
  organizationName?: string | null;
  organizationFounder?: string | null;
  organizationFoundingDate?: string | null;
  organizationAddress?: string | null;
  socials?: ReadonlyArray<{
    key: string;
    url?: string | null;
  }>;
};

/**
 * The fixed `settings.*` Dynamic sources available on every Puck page
 * (ADR-0059): a centralized edit propagates to every page, templated or not.
 * Each declaration carries its registry formatter and HTML escaper; the
 * builder below is the only place a value becomes a sources-map entry.
 */
export const SETTINGS_DYNAMIC_SOURCE_DEFINITIONS: readonly AnyDynamicSourceDefinition[] =
  [
    defineDynamicSource({
      key: "settings.siteName",
      label: "Site name",
      group: "Site",
      category: "text",
      formatter: (settings: SettingsDynamicSourceInput) =>
        formatTextValue(settings.siteName),
    }),
    defineDynamicSource({
      key: "settings.contactEmail",
      label: "Contact email",
      group: "Site",
      category: "text",
      formatter: (settings: SettingsDynamicSourceInput) =>
        formatTextValue(settings.contactEmail),
    }),
    defineDynamicSource({
      key: "settings.organizationName",
      label: "Organisation name",
      group: "Site",
      category: "text",
      formatter: (settings: SettingsDynamicSourceInput) =>
        formatTextValue(settings.organizationName || settings.siteName),
    }),
    defineDynamicSource({
      key: "settings.organizationFounder",
      label: "Organisation founder",
      group: "Site",
      category: "text",
      formatter: (settings: SettingsDynamicSourceInput) =>
        formatTextValue(settings.organizationFounder),
    }),
    defineDynamicSource({
      key: "settings.organizationFoundingDate",
      label: "Organisation founding date",
      group: "Site",
      category: "text",
      formatter: (settings: SettingsDynamicSourceInput) =>
        formatTextValue(settings.organizationFoundingDate),
    }),
    defineDynamicSource({
      key: "settings.organizationAddress",
      label: "Organisation address",
      group: "Site",
      category: "text",
      formatter: (settings: SettingsDynamicSourceInput) =>
        formatTextValue(settings.organizationAddress),
    }),
    defineDynamicSource({
      key: "settings.logoUrl",
      label: "Logo",
      group: "Site",
      category: "image",
      formatter: (settings: SettingsDynamicSourceInput) =>
        formatDynamicImage(
          settings.logoUrl
            ? {
                src: settings.logoUrl,
                alt: settings.siteName ?? undefined,
              }
            : null,
        ),
    }),
    defineDynamicSource({
      key: "settings.siteUrl",
      label: "Site URL",
      group: "Site",
      category: "url",
      formatter: (settings: SettingsDynamicSourceInput) =>
        formatDynamicUrl(settings.siteUrl),
    }),
  ];

/** The key of a configured social channel's url source. */
export function getSocialDynamicSourceKey(channelKey: string): string {
  return `settings.social.${channelKey.toLowerCase()}`;
}

/** One social channel's url-source declaration. */
export function defineSocialDynamicSource(
  channelKey: string,
): DynamicSourceDefinition<string | null | undefined, string | null> {
  const key = channelKey.toLowerCase();

  return defineDynamicSource({
    key: getSocialDynamicSourceKey(channelKey),
    label: `Social: ${key.charAt(0).toUpperCase()}${key.slice(1)}`,
    group: "Site",
    category: "url",
    formatter: (value: string | null | undefined) => formatDynamicUrl(value),
  });
}

/**
 * The full settings vocabulary for one Settings read: the fixed fields plus
 * one url source per configured social channel with an address. This is the
 * same list the picker offers and the settings builder produces.
 */
export function getSettingsDynamicSourceDefinitions(
  socials: SettingsDynamicSourceInput["socials"] = [],
): AnyDynamicSourceDefinition[] {
  const definitions = [...SETTINGS_DYNAMIC_SOURCE_DEFINITIONS];

  for (const social of socials ?? []) {
    const url = social.url?.trim();
    if (!url) continue;
    definitions.push(defineSocialDynamicSource(social.key));
  }

  return definitions;
}

/**
 * Build the `settings.*` sources map. Every entry comes from its registry
 * definition, so formatter and escaper are fixed in one place.
 */
export function buildSettingsDynamicSources(
  settings: SettingsDynamicSourceInput,
): DynamicSources {
  const sources: Record<string, DynamicSourceValue> = {};

  for (const definition of SETTINGS_DYNAMIC_SOURCE_DEFINITIONS) {
    sources[definition.key] = buildDynamicSourceValue(definition, settings);
  }

  for (const social of settings.socials ?? []) {
    const url = social.url?.trim();
    if (!url) continue;

    const definition = defineSocialDynamicSource(social.key);
    sources[definition.key] = buildDynamicSourceValue(definition, url);
  }

  return sources;
}

/**
 * The settings-only picker metadata for a normal Page editor: the catalog the
 * field controls show and the same sources map the published settings pass
 * consumes, so picker previews and the canvas resolve identically.
 */
export function buildSettingsDynamicPickerMetadata(
  settings: SettingsDynamicSourceInput,
): { sources: DynamicPickerSource[]; values: DynamicSources } {
  const values = buildSettingsDynamicSources(settings);
  return {
    sources: buildDynamicPickerSources(
      getSettingsDynamicSourceDefinitions(settings.socials),
      values,
    ),
    values,
  };
}

/**
 * Build the complete sources map a page render consumes: settings sources
 * first, entity sources on top (a template's entity vocabulary takes
 * precedence over a colliding settings key). Both the public pass and the
 * template builder call this helper, so their maps cannot diverge.
 */
export function buildMergedDynamicSources(
  settings: SettingsDynamicSourceInput,
  entitySources?: DynamicSources,
): DynamicSources {
  const settingsSources = buildSettingsDynamicSources(settings);

  return entitySources ? { ...settingsSources, ...entitySources } : settingsSources;
}
