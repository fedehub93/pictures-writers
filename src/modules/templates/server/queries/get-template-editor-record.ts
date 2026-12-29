import "server-only";

import type { Data } from "@puckeditor/core";
import type { ContentStatus } from "@/generated/prisma";
import { db } from "@/shared/lib/db";

import { hydratePuckForms } from "@/puck/utils/hydrate-puck-forms";

import type { TemplatePageTypeValue } from "../../registry";

export interface TemplateEditorRecord {
  rootId: string;
  name: string;
  pageType: TemplatePageTypeValue;
  version: {
    id: string;
    version: number;
    status: ContentStatus;
    puckData: Data | null;
  };
}

/**
 * The current revision of a template, with its Puck forms hydrated, as the
 * editor page needs it. `null` when the root or its current version is gone.
 */
export async function getTemplateEditorRecord(
  rootId: string,
): Promise<TemplateEditorRecord | null> {
  const root = await db.templateRoot.findUnique({
    where: { id: rootId },
    include: { currentVersion: true },
  });

  if (!root?.currentVersion) return null;

  return {
    rootId: root.id,
    name: root.name,
    pageType: root.pageType,
    version: {
      id: root.currentVersion.id,
      version: root.currentVersion.version,
      status: root.currentVersion.status,
      puckData: root.currentVersion.puckData
        ? await hydratePuckForms(root.currentVersion.puckData)
        : null,
    },
  };
}
