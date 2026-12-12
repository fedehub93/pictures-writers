import "server-only";

import { ContentStatus, PageEditorType, type Prisma } from "@/generated/prisma";

import { createPageVersionSeo } from "./page-seo";
import { HOME_PAGE_SLUG, HOME_PAGE_TITLE } from "../constants";
import { STARTER_HOME_PUCK_DATA } from "./starter-home";

/**
 * Create the neutral, already-published Home for a fresh Installation.
 *
 * The root, its one live version, the SEO row and both special version
 * pointers are written through the caller's transaction, so a Bootstrap that
 * fails later leaves no half-created Home behind. The version becomes both the
 * current and the live one: there is no draft to review on a brand-new site.
 */
export async function createStarterHome(
  tx: Prisma.TransactionClient,
  userId: string,
) {
  const now = new Date();

  const seo = await createPageVersionSeo(tx, HOME_PAGE_TITLE, {
    noIndex: false,
    noFollow: false,
  });

  const root = await tx.pageRoot.create({ data: { slug: HOME_PAGE_SLUG } });

  const version = await tx.pageVersion.create({
    data: {
      rootId: root.id,
      version: 1,
      status: ContentStatus.PUBLISHED,
      title: HOME_PAGE_TITLE,
      editorType: PageEditorType.PUCK,
      puckData: structuredClone(STARTER_HOME_PUCK_DATA),
      userId,
      seoId: seo.id,
      publishedAt: now,
    },
  });

  await tx.pageRoot.update({
    where: { id: root.id },
    data: {
      currentVersionId: version.id,
      liveVersionId: version.id,
      firstPublishedAt: now,
    },
  });

  return root;
}
