import "server-only";

import { ContentStatus, type TemplateVersion } from "@/generated/prisma";
import { db } from "@/shared/lib/db";

import {
  findDuplicateCssId,
  formatDuplicateCssIdMessage,
} from "@/puck/lib/css-id";
import { dehydratePuckForms } from "@/puck/utils/dehydrate-puck-forms";

import { EMPTY_PUCK_DATA } from "../constants";
import type { TemplateUpdateValues } from "../schemas";

import { PageTemplateError } from "./errors";
import { acquireTemplateRootLock } from "./lock-template";

export interface SavedTemplateVersion extends TemplateVersion {
  name: string;
}

/**
 * Persist an edit to the current revision of a Page template root.
 *
 * - When the current revision is not live, it is updated in place: a draft
 *   stays a single row while the editor iterates.
 * - When the current revision is live, the edit forks a new `CHANGED` revision
 *   so every page the template serves keeps the published version until the
 *   change is published.
 *
 * Only the root's current revision can be edited: anything else is stale
 * history and must not be rewritten in place.
 *
 * Saving never revalidates: a draft is private, and the public render reads
 * the live version, which this edit cannot change.
 */
export async function saveTemplateVersion(
  input: TemplateUpdateValues,
): Promise<SavedTemplateVersion> {
  const { id, rootId } = input;

  return db.$transaction(async (tx) => {
    await acquireTemplateRootLock(tx, rootId);

    const root = await tx.templateRoot.findUnique({ where: { id: rootId } });
    if (!root) {
      throw new PageTemplateError("NOT_FOUND", "Template not found");
    }

    const current = await tx.templateVersion.findFirst({
      where: { id, rootId },
    });
    if (!current) {
      throw new PageTemplateError("NOT_FOUND", "Template not found");
    }

    if (root.currentVersionId !== current.id) {
      throw new PageTemplateError(
        "STALE_VERSION",
        "Template version is not the current one",
      );
    }

    const nextPuckData = resolvePuckData(input, current);

    // Uniqueness is per saved document: two templates are separate documents,
    // so they may reuse a fragment.
    const duplicateCssId = findDuplicateCssId(nextPuckData);
    if (duplicateCssId) {
      throw new PageTemplateError(
        "DUPLICATE_CSS_ID",
        formatDuplicateCssIdMessage(duplicateCssId),
      );
    }

    if (root.liveVersionId === current.id) {
      const latest = await tx.templateVersion.aggregate({
        where: { rootId },
        _max: { version: true },
      });
      const nextVersionNumber = (latest._max.version ?? 0) + 1;

      const forked = await tx.templateVersion.create({
        data: {
          rootId,
          version: nextVersionNumber,
          status: ContentStatus.CHANGED,
          puckData: nextPuckData,
          userId: current.userId,
        },
      });

      await tx.templateRoot.update({
        where: { id: rootId },
        data: { currentVersionId: forked.id },
      });

      return { ...forked, name: root.name };
    }

    const updated = await tx.templateVersion.update({
      where: { id: current.id },
      data: { puckData: nextPuckData },
    });

    return { ...updated, name: root.name };
  });
}

function resolvePuckData(
  input: TemplateUpdateValues,
  current: { puckData: PrismaJson.PuckData | null },
): PrismaJson.PuckData {
  if (input.puckData != null) {
    return dehydratePuckForms(input.puckData);
  }

  if (current.puckData != null) {
    return current.puckData;
  }

  return EMPTY_PUCK_DATA;
}
