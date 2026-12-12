/** The largest number of cards a LatestPosts block may ask for. */
export const LATEST_POSTS_MAX_LIMIT = 12;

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
 * Invalid or missing values fall back to three; a number outside the supported
 * range is clamped instead of rejected, so a hand-edited document cannot make
 * the block render an unbounded collection.
 */
export function normalizeLatestPostsLimit(value: unknown): number {
  const parsed =
    typeof value === "number"
      ? value
      : typeof value === "string"
        ? Number.parseInt(value, 10)
        : Number.NaN;

  if (!Number.isFinite(parsed)) return 3;

  return Math.min(Math.max(Math.trunc(parsed), 1), LATEST_POSTS_MAX_LIMIT);
}
