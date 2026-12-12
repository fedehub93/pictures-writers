import type { Prisma } from "@/generated/prisma";

/**
 * The roots the normal page route and the sitemap may list: every published
 * Page except the one referenced as the Home, which is served at `/` only
 * (ADR-0052). Shared so the route cannot expose the internal slug as a second
 * public URL while the sitemap still lists it, or the reverse.
 */
export function publishedPageRootsWhere(
  homePageId: string | null,
): Prisma.PageRootWhereInput {
  return {
    liveVersion: { isNot: null },
    ...(homePageId ? { id: { not: homePageId } } : {}),
  };
}
