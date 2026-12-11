import { db } from "@/shared/lib/db";

import { getSettings } from "@/data/settings";

import {
  hydratePublishedPage,
  publishedPageRootInclude,
} from "./hydrate-published-page";

/**
 *
 * @param slug Get Published Page By Slug
 * @returns
 */

export const getPublishedPageBySlug = async (slug: string) => {
  const root = await db.pageRoot.findUnique({
    where: {
      slug,
    },
    include: publishedPageRootInclude,
  });

  if (!root || !root.liveVersion) return null;

  // The Home is served at `/` only. Returning null here keeps the normal page
  // route from publishing its internal slug as a second URL (ADR-0052).
  const { homePageId } = await getSettings();
  if (root.id === homePageId) return null;

  return hydratePublishedPage(root);
};

export type GetPublishedPageBySlug = Awaited<
  ReturnType<typeof getPublishedPageBySlug>
>;
