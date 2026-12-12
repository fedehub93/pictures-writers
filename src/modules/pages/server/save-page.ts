import "server-only";

import { ContentStatus } from "@/generated/prisma";
import { db } from "@/shared/lib/db";

import { findDuplicateCssId } from "@/puck/lib/css-id";
import { dehydratePuckForms } from "@/puck/utils/dehydrate-puck-forms";

import type { PageUpdateValues } from "../schemas";
import { INITIAL_PUCK_DATA } from "../constants";

import { PageError } from "./errors";
import { isHomePageRoot } from "./home-reference";
import { acquirePageRootLock } from "./lock-page-root";

/**
 * Persist an edit to the current revision of a Page root.
 *
 * - When the current revision is not live, it is updated in place: a draft
 *   stays a single row while the editor iterates.
 * - When the current revision is live, the edit forks a new `CHANGED` revision
 *   so the live site keeps serving the published version until the change is
 *   published.
 */
export async function savePageVersion(input: PageUpdateValues) {
  const { id, rootId } = input;

  return db.$transaction(async (tx) => {
    await acquirePageRootLock(tx, rootId);

    const root = await tx.pageRoot.findUnique({ where: { id: rootId } });
    if (!root) {
      throw new PageError("NOT_FOUND", "Page not found");
    }

    const current = await tx.pageVersion.findFirst({ where: { id, rootId } });
    if (!current) {
      throw new PageError("NOT_FOUND", "Page not found");
    }

    const nextTitle = input.title ?? current.title;
    const nextSlug = input.slug ?? root.slug;
    const nextSeoId = input.seoId !== undefined ? input.seoId : current.seoId;
    const nextPuckData = resolvePuckData(input, current);
    rejectDuplicateCssIds(nextPuckData);

    // The Home's internal slug is the page's stable identity and its only
    // public URL is `/`; the title stays editable, the slug does not.
    if (nextSlug !== root.slug && (await isHomePageRoot(tx, rootId))) {
      throw new PageError("HOME_SLUG_LOCKED", "Home slug cannot be renamed");
    }

    if (root.liveVersionId === current.id) {
      const latest = await tx.pageVersion.aggregate({
        where: { rootId },
        _max: { version: true },
      });
      const nextVersionNumber = (latest._max.version ?? 0) + 1;

      const forked = await tx.pageVersion.create({
        data: {
          rootId,
          version: nextVersionNumber,
          status: ContentStatus.CHANGED,
          title: nextTitle,
          editorType: current.editorType,
          puckData: nextPuckData,
          seoId: nextSeoId,
          userId: current.userId,
          imageCoverId: current.imageCoverId,
        },
      });

      await tx.pageRoot.update({
        where: { id: rootId },
        data: { currentVersionId: forked.id, slug: nextSlug },
      });

      return { ...forked, slug: nextSlug };
    }

    const updated = await tx.pageVersion.update({
      where: { id: current.id },
      data: {
        title: nextTitle,
        puckData: nextPuckData,
        ...(input.seoId !== undefined ? { seoId: nextSeoId } : {}),
      },
    });

    if (nextSlug !== root.slug) {
      await tx.pageRoot.update({
        where: { id: rootId },
        data: { slug: nextSlug },
      });
    }

    return { ...updated, slug: nextSlug };
  });
}

/**
 * Refuse a document that would give two blocks the same internal anchor.
 *
 * Uniqueness is per saved document: a Page version and a Site region version
 * are separate documents, so the header and the page may reuse a fragment.
 */
function rejectDuplicateCssIds(puckData: PrismaJson.PuckData): void {
  const duplicate = findDuplicateCssId(puckData);

  if (duplicate) {
    throw new PageError(
      "DUPLICATE_CSS_ID",
      `Il CSS ID "#${duplicate}" è usato da più di un blocco: ogni blocco deve avere un ID unico.`,
    );
  }
}

function resolvePuckData(
  input: PageUpdateValues,
  current: { puckData: PrismaJson.PuckData | null },
): PrismaJson.PuckData {
  if (input.puckData != null) {
    return dehydratePuckForms(input.puckData);
  }

  if (current.puckData != null) {
    return current.puckData;
  }

  return INITIAL_PUCK_DATA;
}
