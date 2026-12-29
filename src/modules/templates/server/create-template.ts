import "server-only";

import { ContentStatus } from "@/generated/prisma";
import { db } from "@/shared/lib/db";

import { EMPTY_PUCK_DATA } from "../constants";
import type { TemplateCreateValues } from "../schemas";

import {
  presentTemplateVersion,
  type TemplateVersionView,
} from "./present-template-version";

export interface CreateTemplateInput extends TemplateCreateValues {
  userId: string;
}

/**
 * Create a Page template root plus its first `DRAFT` version.
 *
 * Unlike a Site region, a template root is not idempotent on a natural key:
 * many templates can serve one page type, and the root's identity is its id
 * (ADR-0057), so every call creates a new template the editor then names and
 * composes.
 */
export async function createTemplate({
  pageType,
  name,
  userId,
}: CreateTemplateInput): Promise<TemplateVersionView> {
  const { root, version } = await db.$transaction(async (tx) => {
    const root = await tx.templateRoot.create({
      data: { pageType, name },
    });

    const version = await tx.templateVersion.create({
      data: {
        rootId: root.id,
        version: 1,
        status: ContentStatus.DRAFT,
        puckData: EMPTY_PUCK_DATA,
        userId,
      },
    });

    await tx.templateRoot.update({
      where: { id: root.id },
      data: { currentVersionId: version.id },
    });

    return { root, version };
  });

  return presentTemplateVersion(root, version);
}
