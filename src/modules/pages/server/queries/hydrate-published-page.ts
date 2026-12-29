import type { Prisma } from "@/generated/prisma";

import { hydratePuckForms } from "@/puck/utils/hydrate-puck-forms";

import { resolveSmartLinksInPuckData } from "@/modules/site-regions/server/resolve-link";

import { resolveDynamicValuesWithSettings } from "@/shared/lib/resolve-dynamic-values-with-settings";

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
 * forms are hydrated, Smart links are resolved against their live targets, and
 * Dynamic values resolve with the settings-only sources map every Puck page
 * shares (ADR-0059). Admin queries keep the raw document instead.
 */
export async function hydratePublishedPage(root: PublishedPageRoot) {
  const version = root.liveVersion;
  if (!version) return null;

  const puckData = version.puckData
    ? await hydratePuckForms(version.puckData)
    : null;

  let resolvedPuckData: typeof puckData = null;
  if (puckData) {
    const withLinks = await resolveSmartLinksInPuckData(puckData);
    resolvedPuckData = await resolveDynamicValuesWithSettings(withLinks);
  }

  return {
    id: version.id,
    rootId: root.id,
    title: version.title,
    slug: root.slug,
    editorType: version.editorType,
    puckData: resolvedPuckData,
    firstPublishedAt: root.firstPublishedAt,
    updatedAt: version.updatedAt,
    seo: version.seo,
  };
}
