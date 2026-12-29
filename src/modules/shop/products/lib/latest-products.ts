/** The largest number of cards a Products block may ask for. */
export const PRODUCTS_MAX_LIMIT = 12;

/** The limit a block renders when the author never set one. */
export const PRODUCTS_DEFAULT_LIMIT = 3;

/** One live product as the Products collection block renders it. */
export type LatestProduct = {
  id: string;
  rootId: string;
  slug: string;
  title: string;
  category: { title: string; slug: string } | null;
  imageCover: { url: string; altText: string | null } | null;
  price: number | null;
  discountedPrice: number | null;
  metadata: unknown;
};

/**
 * The number of cards an authored limit resolves to.
 *
 * Invalid or missing values fall back to {@link PRODUCTS_DEFAULT_LIMIT}; a
 * value outside the supported range is clamped instead of rejected, so a
 * hand-edited document cannot make the block render an unbounded collection.
 * The caller may raise the ceiling for an internal read (the builder snapshot
 * carries more rows than a block ever renders).
 */
export function normalizeProductsLimit(
  value: unknown,
  max: number = PRODUCTS_MAX_LIMIT,
): number {
  const parsed =
    typeof value === "number"
      ? value
      : typeof value === "string"
        ? Number.parseInt(value, 10)
        : Number.NaN;

  if (!Number.isFinite(parsed)) return PRODUCTS_DEFAULT_LIMIT;

  return Math.min(Math.max(Math.trunc(parsed), 1), max);
}
