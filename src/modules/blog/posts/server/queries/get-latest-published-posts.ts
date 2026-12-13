import { db } from "@/shared/lib/db";

import {
  mediaPresentationSelect,
  withMediaUrl,
} from "@/modules/media/lib/media-address";
import { getMediaBlurDataURL } from "@/modules/media/lib/media-metadata";

import {
  normalizeLatestPostsLimit,
  type LatestPost,
} from "../../lib/latest-posts";

/**
 * How many live posts the builder snapshot carries.
 *
 * Larger than the block maximum so an optional category filter still has
 * matching rows in the snapshot after the client-side filter. The public render
 * always queries the exact set with the same limit, so the cap only affects the
 * canvas preview.
 */
export const LATEST_POSTS_PREVIEW_LIMIT = 24;

export type { LatestPost };

export type GetLatestPublishedPostsInput = {
  limit?: number;
  /** Optional single blog category, by its public slug. */
  categorySlug?: string | null;
};

/**
 * The live posts behind a LatestPosts block.
 *
 * Only roots with a live version are considered, so drafts and revisions that
 * were never published can never reach the block. Ordering matches the legacy
 * latest-articles section: newest first by the first publication of the root.
 * A category filter applies to the live version's own taxonomy, not to a
 * draft's.
 */
export async function getLatestPublishedPosts({
  limit = 3,
  categorySlug,
}: GetLatestPublishedPostsInput = {}): Promise<LatestPost[]> {
  // The public block never asks for more than LATEST_POSTS_MAX_LIMIT; the
  // builder snapshot deliberately reads a wider recent window.
  const take = normalizeLatestPostsLimit(limit, LATEST_POSTS_PREVIEW_LIMIT);
  const normalizedCategorySlug = categorySlug?.trim();

  const roots = await db.postRoot.findMany({
    where: normalizedCategorySlug
      ? {
          liveVersion: {
            is: {
              categories: {
                some: { category: { slug: normalizedCategorySlug } },
              },
            },
          },
        }
      : { liveVersion: { isNot: null } },
    orderBy: [{ firstPublishedAt: "desc" }, { id: "asc" }],
    take,
    select: {
      id: true,
      slug: true,
      firstPublishedAt: true,
      liveVersion: {
        select: {
          id: true,
          title: true,
          description: true,
          publishedAt: true,
          updatedAt: true,
          imageCover: { select: mediaPresentationSelect },
          categories: {
            select: {
              category: {
                select: { id: true, title: true, slug: true },
              },
            },
            orderBy: { sort: "asc" },
          },
          authors: {
            select: {
              user: {
                select: { firstName: true, lastName: true },
              },
            },
            orderBy: { sort: "asc" },
          },
        },
      },
    },
  });

  return roots.flatMap((root) => {
    const version = root.liveVersion;
    if (!version) return [];

    return [
      {
        id: version.id,
        rootId: root.id,
        slug: root.slug,
        title: version.title,
        description: version.description,
        imageCoverUrl: version.imageCover
          ? withMediaUrl(version.imageCover).url
          : "",
        imageCoverAlt: version.imageCover?.altText ?? "",
        imageCoverBlurDataURL: getMediaBlurDataURL(version.imageCover),
        authors: version.authors.map(({ user }) => user),
        categories: version.categories.map(({ category }) => category),
        publishedAt:
          root.firstPublishedAt ?? version.publishedAt ?? version.updatedAt,
      },
    ];
  });
}
