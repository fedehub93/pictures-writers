import "server-only";

import type { ContentStatus } from "@/generated/prisma";
import { db } from "@/shared/lib/db";

import {
  getCategoryAssignmentScope,
  TEMPLATE_PAGE_TYPES,
  type TemplatePageTypeValue,
} from "../../registry";
import { PAGE_TYPE_LABELS } from "../../constants";
import {
  type TemplateCategoryOverride,
  type TemplatePageTypeSection,
  type TemplateSummary,
} from "../../lib/template-presentation";

interface TemplateRootForSummary {
  id: string;
  name: string;
  pageType: TemplatePageTypeValue;
  firstPublishedAt: Date | null;
  updatedAt: Date;
  currentVersion: {
    id: string;
    version: number;
    status: ContentStatus;
    updatedAt: Date;
  } | null;
  liveVersion: { version: number; publishedAt: Date | null } | null;
}

function toTemplateSummary(root: TemplateRootForSummary): TemplateSummary {
  return {
    rootId: root.id,
    name: root.name,
    hasLiveVersion: root.liveVersion !== null,
    currentVersionId: root.currentVersion?.id ?? null,
    currentVersionNumber: root.currentVersion?.version ?? null,
    currentStatus: root.currentVersion?.status ?? null,
    liveVersionNumber: root.liveVersion?.version ?? null,
    publishedAt: root.liveVersion?.publishedAt ?? null,
    // The root row is only touched when a version forks, so the current
    // version is the honest "last updated" signal for in-place draft saves.
    updatedAt: root.currentVersion?.updatedAt ?? root.updatedAt,
  };
}

/**
 * Everything the Page templates list needs, in one read: the templates of
 * every page type with their current/live version state, the assignment rules,
 * and both taxonomies for the per-category overrides. The section layout
 * mirrors the registry, so a new page type appears with no extra wiring.
 */
export async function listPageTemplateSections(): Promise<
  TemplatePageTypeSection[]
> {
  const [roots, assignments, postCategories, productCategories] =
    await Promise.all([
      db.templateRoot.findMany({
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          name: true,
          pageType: true,
          firstPublishedAt: true,
          updatedAt: true,
          currentVersion: {
            select: { id: true, version: true, status: true, updatedAt: true },
          },
          liveVersion: { select: { version: true, publishedAt: true } },
        },
      }),
      db.templateAssignment.findMany({
        select: {
          pageType: true,
          scope: true,
          templateRootId: true,
          postCategoryId: true,
          productCategoryId: true,
        },
      }),
      db.category.findMany({
        orderBy: { title: "asc" },
        select: { id: true, title: true, slug: true },
      }),
      db.productCategory.findMany({
        orderBy: { title: "asc" },
        select: { id: true, title: true, slug: true },
      }),
    ]);

  return TEMPLATE_PAGE_TYPES.map((pageType) => {
    const categoryScope = getCategoryAssignmentScope(pageType);
    const taxonomy =
      categoryScope?.target === "productCategoryId"
        ? productCategories
        : postCategories;

    const typeRules = assignments.filter(
      (rule) => rule.pageType === pageType,
    );
    const defaultRule = typeRules.find(
      (rule) => rule.scope === "TYPE_DEFAULT",
    );

    const overrides: TemplateCategoryOverride[] = taxonomy.map((category) => {
      const rule = categoryScope
        ? typeRules.find(
            (candidate) =>
              candidate.scope === categoryScope.scope &&
              (categoryScope.target === "postCategoryId"
                ? candidate.postCategoryId === category.id
                : candidate.productCategoryId === category.id),
          )
        : undefined;

      return {
        id: category.id,
        title: category.title,
        slug: category.slug,
        templateRootId: rule?.templateRootId ?? null,
      };
    });

    return {
      pageType,
      title: PAGE_TYPE_LABELS[pageType].title,
      description: PAGE_TYPE_LABELS[pageType].description,
      defaultTemplateRootId: defaultRule?.templateRootId ?? null,
      templates: roots
        .filter((root) => root.pageType === pageType)
        .map(toTemplateSummary),
      categories: overrides,
    };
  });
}
