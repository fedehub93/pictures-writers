/** The largest number of cards a Reviews block may ask for. */
export const REVIEWS_MAX_LIMIT = 12;

/** The limit a Reviews block renders when the author never set one. */
export const REVIEWS_DEFAULT_LIMIT = 4;

/**
 * How many reviews the builder snapshot carries.
 *
 * A Reviews block has no product filter, so the snapshot only has to cover the
 * largest limit an author can author.
 */
export const REVIEWS_PREVIEW_LIMIT = REVIEWS_MAX_LIMIT;

/** The smallest and largest card grid a Reviews block may ask for. */
export const REVIEWS_MIN_COLUMNS = 1;
export const REVIEWS_MAX_COLUMNS = 4;

/** The number of columns a dropped block uses, matching the legacy section. */
export const REVIEWS_DEFAULT_COLUMNS = 2;

/** One published review as a collection block renders it. */
export type PublishedReview = {
  id: string;
  reviewerName: string | null;
  role: string | null;
  rating: number;
  comment: string | null;
  date: Date;
  verifiedPurchase: boolean;
};

function toInteger(value: unknown): number {
  const parsed =
    typeof value === "number"
      ? value
      : typeof value === "string"
        ? Number.parseInt(value, 10)
        : Number.NaN;

  return Number.isFinite(parsed) ? Math.trunc(parsed) : Number.NaN;
}

/**
 * The number of cards an authored limit resolves to.
 *
 * Invalid or missing values fall back to {@link REVIEWS_DEFAULT_LIMIT}; a value
 * outside the supported range is clamped instead of rejected, so a hand-edited
 * document cannot make the block render an unbounded collection. The caller
 * may raise the ceiling for an internal read (the builder snapshot).
 */
export function normalizeReviewsLimit(
  value: unknown,
  max: number = REVIEWS_MAX_LIMIT,
): number {
  const parsed = toInteger(value);

  if (!Number.isFinite(parsed)) return REVIEWS_DEFAULT_LIMIT;

  return Math.min(Math.max(parsed, 1), max);
}

/**
 * The number of columns an authored `columns` choice resolves to.
 *
 * Same rule as the limit: a missing or invalid choice falls back to the
 * default grid, and an out-of-range value is clamped rather than rejected.
 */
export function normalizeReviewsColumns(value: unknown): number {
  const parsed = toInteger(value);

  if (!Number.isFinite(parsed)) return REVIEWS_DEFAULT_COLUMNS;

  return Math.min(Math.max(parsed, REVIEWS_MIN_COLUMNS), REVIEWS_MAX_COLUMNS);
}
