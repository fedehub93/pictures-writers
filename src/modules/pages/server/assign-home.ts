import "server-only";

import { Prisma } from "@/generated/prisma";
import { db } from "@/shared/lib/db";

import { HOME_PAGE_SLUG } from "../constants";

import { PageError } from "./errors";
import { acquirePageRootLock } from "./lock-page-root";

export interface AssignHomeInput {
  rootId: string;
}

export interface AssignHomeResult {
  rootId: string;
  /** The public slug the Page loses by becoming the Home; `null` when it was already `home`. */
  previousSlug: string | null;
}

/**
 * Adopt a published Page as the Installation's Home.
 *
 * The reference and the internal slug are written in one transaction: a failed
 * assignment cannot leave the Installation pointing at a Page it cannot find
 * under the Home identity, or a Page holding the `home` slug with no Home
 * reference. The root is locked so a concurrent edit cannot change what is
 * being adopted, and the settings update is conditional on the Home slot being
 * still free so two concurrent assignments cannot silently replace each other.
 *
 * Only the `PageRoot` slug moves. The Page's title, document and revisions are
 * untouched: adopting a Page does not fork it.
 */
export async function assignHomePage({
  rootId,
}: AssignHomeInput): Promise<AssignHomeResult> {
  try {
    return await db.$transaction(async (tx) => {
      await acquirePageRootLock(tx, rootId);

      const root = await tx.pageRoot.findUnique({
        where: { id: rootId },
        select: { id: true, slug: true, liveVersionId: true },
      });

      if (!root) {
        throw new PageError("NOT_FOUND", "Page not found");
      }

      const settings = await tx.settings.findFirst({
        select: { id: true, homePageId: true },
      });

      if (!settings) {
        throw new PageError("NOT_FOUND", "Installation settings not found");
      }

      if (settings.homePageId) {
        throw new PageError("HOME_ALREADY_ASSIGNED", "Home already assigned");
      }

      if (!root.liveVersionId) {
        throw new PageError("HOME_NOT_PUBLISHED", "Home page is not published");
      }

      if (root.slug !== HOME_PAGE_SLUG) {
        const conflict = await tx.pageRoot.findUnique({
          where: { slug: HOME_PAGE_SLUG },
          select: { id: true },
        });

        if (conflict) {
          throw new PageError("HOME_SLUG_TAKEN", "Home slug already taken");
        }
      }

      // Claim the single Home slot only while it is still empty. A concurrent
      // assignment that committed first makes this a no-op instead of letting
      // the later writer overwrite the reference.
      const claimed = await tx.settings.updateMany({
        where: { id: settings.id, homePageId: null },
        data: { homePageId: root.id },
      });

      if (claimed.count === 0) {
        throw new PageError("HOME_ALREADY_ASSIGNED", "Home already assigned");
      }

      await tx.pageRoot.update({
        where: { id: root.id },
        data: { slug: HOME_PAGE_SLUG },
      });

      return {
        rootId: root.id,
        previousSlug: root.slug === HOME_PAGE_SLUG ? null : root.slug,
      };
    });
  } catch (error) {
    // Two roots racing for the internal slug surface as a unique violation on
    // `PageRoot.slug`; report it as the domain conflict instead of a 500.
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new PageError("HOME_SLUG_TAKEN", "Home slug already taken");
    }

    throw error;
  }
}
