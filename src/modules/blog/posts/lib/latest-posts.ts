/** The largest number of cards a LatestPosts block may ask for. */
export const LATEST_POSTS_MAX_LIMIT = 12;

/** The limit a block renders when the author never set one. */
export const LATEST_POSTS_DEFAULT_LIMIT = 3;

/** One live post as a collection block renders it. */
export type LatestPost = {
  id: string;
  rootId: string;
  slug: string;
  title: string;
  description: string | null;
  imageCoverUrl: string;
  imageCoverAlt: string;
  imageCoverBlurDataURL: string | null;
  authors: { firstName: string | null; lastName: string | null }[];
  categories: { id: string; title: string; slug: string }[];
  publishedAt: Date;
};

/**
 * The number of cards an authored limit resolves to.
 *
 * Invalid or missing values fall back to {@link LATEST_POSTS_DEFAULT_LIMIT}; a
 * value outside the supported range is clamped instead of rejected, so a
 * hand-edited document cannot make the block render an unbounded collection.
 * The caller may raise the ceiling for an internal read (the builder snapshot
 * carries more rows than a block ever renders).
 */
export function normalizeLatestPostsLimit(
  value: unknown,
  max: number = LATEST_POSTS_MAX_LIMIT,
): number {
  const parsed =
    typeof value === "number"
      ? value
      : typeof value === "string"
        ? Number.parseInt(value, 10)
        : Number.NaN;

  if (!Number.isFinite(parsed)) return LATEST_POSTS_DEFAULT_LIMIT;

  return Math.min(Math.max(Math.trunc(parsed), 1), max);
}
