import "server-only";

import type { TemplatePageType } from "@/generated/prisma";
import { db } from "@/shared/lib/db";

import type { TemplateDeleteValues } from "../schemas";

import { PageTemplateError } from "./errors";
import { revalidateTemplatePageType } from "./revalidate-template";

export interface DeletedTemplate {
  rootId: string;
  pageType: TemplatePageType;
}

/**
 * Delete a Page template root. The version rows and every assignment rule
 * referencing the root cascade with it, so deleting a template in use cannot
 * leave an orphan rule: the pages it served fall back to the previous
 * rendering, which is why the page type's route patterns are revalidated too.
 */
export async function deleteTemplateRoot({
  rootId,
}: TemplateDeleteValues): Promise<DeletedTemplate> {
  const root = await db.templateRoot.findUnique({
    where: { id: rootId },
    select: { id: true, pageType: true },
  });
  if (!root) {
    throw new PageTemplateError("NOT_FOUND", "Template not found");
  }

  await db.templateRoot.delete({ where: { id: root.id } });

  revalidateTemplatePageType(root.pageType);

  return { rootId: root.id, pageType: root.pageType };
}
