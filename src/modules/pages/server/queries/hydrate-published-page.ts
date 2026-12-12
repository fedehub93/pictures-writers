import type { Prisma } from "@/generated/prisma";

import { hydratePuckForms } from "@/puck/utils/hydrate-puck-forms";

import { resolveSmartLinksInPuckData } from "@/modules/site-regions/server/resolve-link";

/**
 * The relation shape every public Page read shares: the root plus the live
 * version and the SEO fields the metadata needs. Kept in one place so the
 * slug lookup and the Home lookup cannot drift.
 */
export const publishedPageRootInclude = {
  liveVersion: {
    include: {
      seo: {
        select: {
          title: true,
          description: true,
        },
      },
    },
  },
} satisfies Prisma.PageRootInclude;

export type PublishedPageRoot = Prisma.PageRootGetPayload<{
  include: typeof publishedPageRootInclude;
}>;

/**
 * Turn a root's live version into the object the public renderer consumes:
 * forms are hydrated and Smart links are resolved against their live targets.
 * Admin queries keep the raw document instead.
 */
export async function hydratePublishedPage(root: PublishedPageRoot) {
  const version = root.liveVersion;
  if (!version) return null;

  const puckData = version.puckData
    ? await hydratePuckForms(version.puckData)
    : null;

  return {
    id: version.id,
    rootId: root.id,
    title: version.title,
    slug: root.slug,
    editorType: version.editorType,
    puckData: puckData ? await resolveSmartLinksInPuckData(puckData) : null,
    firstPublishedAt: root.firstPublishedAt,
    updatedAt: version.updatedAt,
    seo: version.seo,
  };
}
