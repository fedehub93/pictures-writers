import { db } from "@/shared/lib/db";

import { getSettings } from "@/data/settings";

import { publishedPageRootsWhere } from "../published-page-roots";

/**
 * The published pages to prebuild for the normal page route. The Home root is
 * excluded: it is served at `/` only, so prebuilding its internal slug would
 * create the second URL the Home must not have (ADR-0052).
 */
export const getPublishedPagesBuilding = async () => {
  const { homePageId } = await getSettings();

  const roots = await db.pageRoot.findMany({
    where: publishedPageRootsWhere(homePageId),
    select: {
      id: true,
      slug: true,
      liveVersion: {
        select: {
          id: true,
        },
      },
    },
    orderBy: {
      firstPublishedAt: "desc",
    },
  });

  return roots.map((root) => ({
    id: root.liveVersion!.id,
    rootId: root.id,
    slug: root.slug,
  }));
};
