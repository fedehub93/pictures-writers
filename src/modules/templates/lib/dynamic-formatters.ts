import { formatDate, formatPrice } from "@/shared/lib/format";

/**
 * Formatters the registry fixes per Dynamic source (ADR-0058). A token yields
 * a display-ready value — no formatting is left to the block consuming it.
 * Both return `null` for an absent/invalid input so a recognized source that
 * resolves to nothing renders empty text.
 */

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
