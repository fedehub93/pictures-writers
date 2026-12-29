import { formatDate, formatPrice } from "@/shared/lib/format";

/**
 * Formatters the registry fixes per Dynamic source (ADR-0058). A token yields
 * a display-ready value — no formatting is left to the block consuming it.
 * Every formatter returns `null` for an absent/invalid input so a recognized
 * source that resolves to nothing renders empty text.
 */

/** A plain text value, unchanged; missing or non-string input is nothing. */
export function formatTextValue(
  value: string | null | undefined,
): string | null {
  return typeof value === "string" ? value : null;
}

/** A localized publication date in the site's established format. */
export function formatLocalizedDate(
  value: Date | string | null | undefined,
): string | null {
  if (value === null || value === undefined) return null;

  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  return formatDate({ date });
}

/** A formatted price in the site's established currency format. */
export function formatPriceValue(
  value: number | null | undefined,
): string | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;

  return formatPrice(value);
}

/** A numeric value rendered as plain text. */
export function formatNumberValue(
  value: number | null | undefined,
): string | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;

  return String(value);
}

/** A comma-separated list; blank entries are dropped and an empty list is nothing. */
export function formatCommaList(
  values: readonly (string | null | undefined)[] | null | undefined,
): string | null {
  if (!Array.isArray(values)) return null;

  const parts = values
    .map((value) => (typeof value === "string" ? value.trim() : ""))
    .filter((value) => value.length > 0);

  return parts.length > 0 ? parts.join(", ") : null;
}

/** Author names joined in the order the relation supplies (editorial order). */
export function formatAuthorNames(
  authors:
    | readonly {
        firstName: string | null;
        lastName: string | null;
      }[]
    | null
    | undefined,
): string | null {
  if (!Array.isArray(authors)) return null;

  return formatCommaList(
    authors.map((author) =>
      [author.firstName, author.lastName].filter(Boolean).join(" "),
    ),
  );
}

/** The free-product label when the acquisition mode is free, nothing otherwise. */
export function formatFreeLabel(
  acquisitionMode: string | null | undefined,
): string | null {
  return acquisitionMode === "FREE" ? "Gratuito" : null;
}
