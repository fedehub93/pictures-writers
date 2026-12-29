import "server-only";

import { ContentStatus, type TemplateVersion } from "@/generated/prisma";
import { db } from "@/shared/lib/db";

import type {
  TemplatePublishValues,
  TemplateUnpublishValues,
} from "../schemas";

import { PageTemplateError } from "./errors";
import { acquireTemplateRootLock } from "./lock-template";
import { revalidateTemplatePageType } from "./revalidate-template";

export interface PublishedTemplateVersion extends TemplateVersion {
  name: string;
}

export interface UnpublishedTemplate {
  rootId: string;
  liveVersionId: null;
}

/**
 * Promote a template version to the root's live version, then revalidate the
 * page type's route patterns: every dynamic page the template can serve must
 * re-render (the `template` scope, ADR-0059).
 *
 * The `TemplateRoot` row is locked for the duration of the transaction so two
 * concurrent publishers serialize: the second call observes an already-live
 * target and becomes a no-op instead of racing a second publication.
 * `firstPublishedAt` is only written the first time a template goes live.
 */
export async function publishTemplateVersion({
  id,
  rootId,
  now = new Date(),
}: TemplatePublishValues & { now?: Date }): Promise<PublishedTemplateVersion> {
  const { published, pageType } = await db.$transaction(async (tx) => {
    await acquireTemplateRootLock(tx, rootId);

    const root = await tx.templateRoot.findUnique({ where: { id: rootId } });
    if (!root) {
      throw new PageTemplateError("NOT_FOUND", "Template not found");
    }

    const target = await tx.templateVersion.findUnique({ where: { id } });
    if (!target || target.rootId !== rootId) {
      throw new PageTemplateError("NOT_FOUND", "Template not found");
    }

    if (
      root.liveVersionId === target.id &&
      target.status === ContentStatus.PUBLISHED
    ) {
      return { published: { ...target, name: root.name }, pageType: root.pageType };
    }

    if (root.liveVersionId && root.liveVersionId !== target.id) {
      await tx.templateVersion.update({
        where: { id: root.liveVersionId },
        data: { status: ContentStatus.CHANGED },
      });
    }

    const published = await tx.templateVersion.update({
      where: { id: target.id },
      data: { status: ContentStatus.PUBLISHED, publishedAt: now },
    });

    await tx.templateRoot.update({
      where: { id: rootId },
      data: {
        liveVersionId: published.id,
        ...(root.firstPublishedAt === null ? { firstPublishedAt: now } : {}),
      },
    });

    return { published: { ...published, name: root.name }, pageType: root.pageType };
  });

  // A template changes the public rendering of an entire page type: every
  // route pattern its pages render on is revalidated (ADR-0059).
  revalidateTemplatePageType(pageType);

  return published;
}

/**
 * Take a template off the public site: clear the root's live pointer and move
 * the published revision back to `CHANGED`, then revalidate the page type —
 * the pages it served fall back to the previous rendering (the chain walks on
 * to the next rule or the hard-coded view). The revision stays the current one
 * so the editor keeps their draft. Locked on the root for symmetry with
 * publish.
 */
export async function unpublishTemplate({
  rootId,
}: TemplateUnpublishValues): Promise<UnpublishedTemplate> {
  const { unpublished, pageType } = await db.$transaction(async (tx) => {
    await acquireTemplateRootLock(tx, rootId);

    const root = await tx.templateRoot.findUnique({ where: { id: rootId } });
    if (!root) {
      throw new PageTemplateError("NOT_FOUND", "Template not found");
    }

    if (!root.liveVersionId) {
      return {
        unpublished: { rootId: root.id, liveVersionId: null },
        pageType: root.pageType,
      };
    }

    await tx.templateVersion.update({
      where: { id: root.liveVersionId },
      data: { status: ContentStatus.CHANGED },
    });

    await tx.templateRoot.update({
      where: { id: root.id },
      data: { liveVersionId: null },
    });

    return {
      unpublished: { rootId: root.id, liveVersionId: null },
      pageType: root.pageType,
    };
  });

  revalidateTemplatePageType(pageType);

  return unpublished;
}
