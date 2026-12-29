import "server-only";

import type {
  ContentStatus,
  TemplatePageType,
  TemplateVersion,
} from "@/generated/prisma";

import { hydratePuckForms } from "@/puck/utils/hydrate-puck-forms";

export interface TemplateVersionView {
  id: string;
  rootId: string;
  pageType: TemplatePageType;
  name: string;
  version: number;
  status: ContentStatus;
  puckData: Awaited<ReturnType<typeof hydratePuckForms>> | null;
  userId: string | null;
  publishedAt: Date | null;
  scheduledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Present a template version with its root identity and hydrated Puck forms.
 * The stored document keeps forms by reference; the editor needs the form
 * content inlined.
 */
export async function presentTemplateVersion(
  root: { id: string; name: string; pageType: TemplatePageType },
  version: TemplateVersion,
): Promise<TemplateVersionView> {
  return {
    id: version.id,
    rootId: root.id,
    pageType: root.pageType,
    name: root.name,
    version: version.version,
    status: version.status,
    puckData: version.puckData
      ? await hydratePuckForms(version.puckData)
      : null,
    userId: version.userId,
    publishedAt: version.publishedAt,
    scheduledAt: version.scheduledAt,
    createdAt: version.createdAt,
    updatedAt: version.updatedAt,
  };
}
