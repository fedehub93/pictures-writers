/**
 * The retention window for terminal scheduler and automation history.
 *
 * Kept free of `server-only` and of the database so the backoffice form and the
 * API route can validate a value with the same rule the pump uses.
 */

export const DEFAULT_HISTORY_RETENTION_DAYS = 30;

/**
 * Ten years. A window longer than this is almost certainly a typo, and a huge
 * day count would overflow the cutoff date. The API route and the form share
 * the bound through `parseHistoryRetentionDays`.
 */
export const MAX_HISTORY_RETENTION_DAYS = 3650;

/**
 * A retention window is a whole number of days, between one and ten years.
 * `null` means the value is not usable and the caller must refuse it (the API
 * route) or fall back to the default (the pump).
 */
export function parseHistoryRetentionDays(value: unknown): number | null {
  const days =
    typeof value === "string"
      ? value.trim() === ""
        ? Number.NaN
        : Number(value)
      : value;

  if (
    typeof days !== "number" ||
    !Number.isInteger(days) ||
    days < 1 ||
    days > MAX_HISTORY_RETENTION_DAYS
  ) {
    return null;
  }

  return days;
}
