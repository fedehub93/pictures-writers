import {
  dynamicImageSource,
  dynamicTextSource,
  dynamicUrlSource,
  type DynamicSourceValue,
  type DynamicSources,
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
 * The `settings.*` Dynamic sources available on every Puck page (ADR-0059):
 * a centralized edit propagates to every page, templated or not. Each entry
 * carries its pre-escaped HTML form, as the sources-map contract requires.
 */
export function buildSettingsDynamicSources(
  settings: SettingsDynamicSourceInput,
): DynamicSources {
  const sources: Record<string, DynamicSourceValue> = {
    "settings.siteName": dynamicTextSource(settings.siteName),
    "settings.contactEmail": dynamicTextSource(settings.contactEmail),
    "settings.organizationName": dynamicTextSource(
      settings.organizationName || settings.siteName,
    ),
    "settings.organizationFounder": dynamicTextSource(
      settings.organizationFounder,
    ),
    "settings.organizationFoundingDate": dynamicTextSource(
      settings.organizationFoundingDate,
    ),
    "settings.organizationAddress": dynamicTextSource(
      settings.organizationAddress,
    ),
    "settings.logoUrl": dynamicImageSource(
      settings.logoUrl
        ? { src: settings.logoUrl, alt: settings.siteName ?? undefined }
        : null,
    ),
    "settings.siteUrl": dynamicUrlSource(settings.siteUrl),
  };

  for (const social of settings.socials ?? []) {
    const url = social.url?.trim();
    if (!url) continue;

    sources[`settings.social.${social.key.toLowerCase()}`] =
      dynamicUrlSource(url);
  }

  return sources;
}
