import { db } from "@/shared/lib/db";

import { getSettings } from "@/data/settings";

import {
  hydratePublishedPage,
  publishedPageRootInclude,
} from "./hydrate-published-page";

/**
 * The Page the Installation serves at `/`, or `null` while the fallback state
 * applies: no Home has been assigned yet, or the assigned root has no live
 * version. Neither case is a 404 — `/` renders the legacy Home instead.
 */
export const getHomePage = async () => {
  const { homePageId } = await getSettings();

  if (!homePageId) return null;

  const root = await db.pageRoot.findUnique({
    where: { id: homePageId },
    include: publishedPageRootInclude,
  });

  if (!root?.liveVersion) return null;

  return hydratePublishedPage(root);
};

export type GetHomePage = Awaited<ReturnType<typeof getHomePage>>;
