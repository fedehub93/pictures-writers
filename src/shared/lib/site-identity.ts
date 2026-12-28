/**
 * The Installation's public identity: the contact address, the metadata
 * language, the default country, and the organisation data its structured data
 * carries.
 *
 * Pure module: the settings API, the admin form and every renderer read the
 * same parsers and formatters, so a locale is stored in one canonical form and
 * each surface only chooses how to spell it.
 */

export const DEFAULT_SITE_LOCALE = "en-US";

const MAX_CONTACT_EMAIL_LENGTH = 254;
/**
 * A logo chosen from the media library stores the media's delivery address,
 * which embeds the rendition manifest in its `mt` token: a full ladder (8
 * widths x 2 formats) measures ~2.6 KB. The cap only guards against a pasted
 * arbitrary URL, so it leaves room for a manifest address with a long key.
 */
const MAX_LOGO_URL_LENGTH = 8192;

/** Maximum length of the organisation fields the Identity form edits. */
export const ORGANIZATION_NAME_MAX_LENGTH = 160;
export const ORGANIZATION_FOUNDER_MAX_LENGTH = 160;
export const ORGANIZATION_ADDRESS_MAX_LENGTH = 400;
export const ORGANIZATION_FOUNDING_DATE_MAX_LENGTH = 20;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const COUNTRY = /^[A-Za-z]{2}$/;

export type OptionalTextResult =
  | { ok: true; value: string | null }
  | { ok: false; error: string };

export function parseContactEmailInput(value: unknown): OptionalTextResult {
  if (value === null || value === undefined) {
    return { ok: true, value: null };
  }

  if (typeof value !== "string") {
    return { ok: false, error: "The contact email must be text." };
  }

  const email = value.trim();
  if (!email) {
    return { ok: true, value: null };
  }

  if (email.length > MAX_CONTACT_EMAIL_LENGTH || !EMAIL.test(email)) {
    return { ok: false, error: "The contact email is not a valid address." };
  }

  return { ok: true, value: email };
}

/**
 * A locale is stored as the canonical BCP 47 tag. `Intl.getCanonicalLocales`
 * both validates the tag and fixes case (`it-it` becomes `it-IT`), so every
 * surface that renders the tag spells it the same way.
 */
export function parseLocaleInput(value: unknown): OptionalTextResult {
  if (value === null || value === undefined) {
    return { ok: true, value: null };
  }

  if (typeof value !== "string") {
    return { ok: false, error: "The locale must be text." };
  }

  const tag = value.trim();
  if (!tag) {
    return { ok: true, value: null };
  }

  try {
    const [canonical] = Intl.getCanonicalLocales(tag);

    if (!canonical) {
      return { ok: false, error: "The locale is not a BCP 47 language tag." };
    }

    return { ok: true, value: canonical };
  } catch {
    return {
      ok: false,
      error: 'The locale must be a BCP 47 language tag such as "it-IT".',
    };
  }
}

export function parseCountryInput(value: unknown): OptionalTextResult {
  if (value === null || value === undefined) {
    return { ok: true, value: null };
  }

  if (typeof value !== "string") {
    return { ok: false, error: "The default country must be text." };
  }

  const country = value.trim();
  if (!country) {
    return { ok: true, value: null };
  }

  if (!COUNTRY.test(country)) {
    return {
      ok: false,
      error: 'The default country must be a two-letter ISO 3166-1 code such as "IT".',
    };
  }

  return { ok: true, value: country.toUpperCase() };
}

export function parseOptionalTextInput(
  value: unknown,
  label: string,
  maxLength: number,
): OptionalTextResult {
  if (value === null || value === undefined) {
    return { ok: true, value: null };
  }

  if (typeof value !== "string") {
    return { ok: false, error: `${label} must be text.` };
  }

  const text = value.trim();
  if (!text) {
    return { ok: true, value: null };
  }

  if (text.length > maxLength) {
    return {
      ok: false,
      error: `${label} must be ${maxLength} characters or fewer.`,
    };
  }

  return { ok: true, value: text };
}

export function parseLogoUrlInput(value: unknown): OptionalTextResult {
  return parseOptionalTextInput(value, "The logo URL", MAX_LOGO_URL_LENGTH);
}

/**
 * The recorded locale, or a neutral default before an Installation records one.
 */
export function siteLocale(locale: string | null | undefined): string {
  return locale?.trim() || DEFAULT_SITE_LOCALE;
}

/** The primary language for the `lang` attribute and `availableLanguage`. */
export function htmlLanguage(locale: string | null | undefined): string {
  return siteLocale(locale).split("-")[0].toLowerCase();
}

/** The full tag for schema.org `inLanguage`. */
export function schemaLanguage(locale: string | null | undefined): string {
  return siteLocale(locale);
}

/** Open Graph spells a locale with an underscore, e.g. `it_IT`. */
export function openGraphLocale(locale: string | null | undefined): string {
  return siteLocale(locale).replace(/-/g, "_");
}
