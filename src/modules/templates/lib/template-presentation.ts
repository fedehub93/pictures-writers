import type { ContentStatus } from "@/generated/prisma";

import type { TemplatePageTypeValue } from "../registry";

export type TemplateStatusBadgeVariant = "default" | "secondary" | "outline";

export interface TemplateSummary {
  rootId: string;
  name: string;
  /** Whether the template has a live version resolution can render. */
  hasLiveVersion: boolean;
  currentVersionId: string | null;
  currentVersionNumber: number | null;
  currentStatus: ContentStatus | null;
  liveVersionNumber: number | null;
  publishedAt: Date | null;
  updatedAt: Date | null;
}

export interface TemplateCategoryOverride {
  id: string;
  title: string;
  slug: string;
  templateRootId: string | null;
}

export interface TemplatePageTypeSection {
  pageType: TemplatePageTypeValue;
  title: string;
  description: string;
  defaultTemplateRootId: string | null;
  templates: TemplateSummary[];
  categories: TemplateCategoryOverride[];
}

const STATUS_PRESENTATION: Record<
  ContentStatus,
  { label: string; variant: TemplateStatusBadgeVariant }
> = {
  DRAFT: { label: "Draft", variant: "secondary" },
  CHANGED: { label: "Unpublished changes", variant: "secondary" },
  PUBLISHED: { label: "Published", variant: "default" },
  SCHEDULED: { label: "Scheduled", variant: "outline" },
};

export function getTemplateStatusLabel(
  status: ContentStatus | null,
): string {
  return status === null ? "Empty" : STATUS_PRESENTATION[status].label;
}

export function getTemplateStatusVariant(
  status: ContentStatus | null,
): TemplateStatusBadgeVariant {
  return status === null ? "outline" : STATUS_PRESENTATION[status].variant;
}
