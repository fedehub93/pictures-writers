import "server-only";

import type { Prisma } from "@/generated/prisma";
import { db } from "@/shared/lib/db";

import {
  TEMPLATE_PAGE_TYPE_REGISTRY,
  getCategoryAssignmentScope,
  type AssignmentTargetColumn,
  type TemplatePageTypeValue,
} from "../registry";
import type {
  TemplateAssignCategoryValues,
  TemplateAssignDefaultValues,
} from "../schemas";

import { PageTemplateError } from "./errors";
import { revalidateTemplatePageType } from "./revalidate-template";

export interface AssignmentOutcome {
  templateRootId: string | null;
}

/**
 * Set or clear the type-default rule of a page type. Assignment rules
 * reference roots, never versions, so the rule survives every republish of
 * the template it points at (ADR-0057).
 *
 * The slot is written as a replace inside one transaction: the partial unique
 * index (one default per page type) keeps the invariant even under a race, and
 * a concurrent clash surfaces as a conflict rather than a duplicate rule.
 */
export async function assignDefaultTemplate({
  pageType,
  templateRootId,
}: TemplateAssignDefaultValues): Promise<AssignmentOutcome> {
  const entry = TEMPLATE_PAGE_TYPE_REGISTRY[pageType];
  if (!entry.admittedScopes.some((scope) => scope.scope === "TYPE_DEFAULT")) {
    // Fail closed: a registry entry that drops the default level cannot be
    // written past the registry.
    throw new PageTemplateError(
      "SCOPE_NOT_ADMITTED",
      "Page type does not admit a type default",
    );
  }

  if (templateRootId) {
    await ensureTemplateServesType(pageType, templateRootId);
  }

  const rule = await db.$transaction(async (tx) => {
    await tx.templateAssignment.deleteMany({
      where: { pageType, scope: "TYPE_DEFAULT" },
    });

    if (!templateRootId) return null;

    return tx.templateAssignment.create({
      data: { pageType, scope: "TYPE_DEFAULT", templateRootId },
    });
  });

  revalidateTemplatePageType(pageType);

  return { templateRootId: rule?.templateRootId ?? null };
}

/**
 * Set or clear one category's override for a page type.
 *
 * For a detail type the rule is `CATEGORY`-scoped to the taxonomy term
 * containing the entity; for an archive the category is the entity itself, so
 * the rule is `ENTITY`-scoped. Both the scope and its target column come from
 * the registry — the same declaration the database CHECK enforces — so this
 * function never invents a pairing the schema rejects.
 */
export async function assignCategoryTemplate({
  pageType,
  categoryId,
  templateRootId,
}: TemplateAssignCategoryValues): Promise<AssignmentOutcome> {
  const categoryScope = getCategoryAssignmentScope(pageType);
  if (!categoryScope) {
    throw new PageTemplateError(
      "SCOPE_NOT_ADMITTED",
      "Page type does not admit a category override",
    );
  }
  const { scope, target: categoryColumn } = categoryScope;

  await ensureCategoryExists(categoryColumn, categoryId);
  if (templateRootId) {
    await ensureTemplateServesType(pageType, templateRootId);
  }

  const slotWhere: Prisma.TemplateAssignmentWhereInput =
    categoryColumn === "postCategoryId"
      ? { pageType, scope, postCategoryId: categoryId }
      : { pageType, scope, productCategoryId: categoryId };

  const rule = await db.$transaction(async (tx) => {
    await tx.templateAssignment.deleteMany({ where: slotWhere });

    if (!templateRootId) return null;

    const data: Prisma.TemplateAssignmentUncheckedCreateInput =
      categoryColumn === "postCategoryId"
        ? {
            pageType,
            scope,
            templateRootId,
            postCategoryId: categoryId,
          }
        : {
            pageType,
            scope,
            templateRootId,
            productCategoryId: categoryId,
          };

    return tx.templateAssignment.create({ data });
  });

  revalidateTemplatePageType(pageType);

  return { templateRootId: rule?.templateRootId ?? null };
}

async function ensureTemplateServesType(
  pageType: TemplatePageTypeValue,
  templateRootId: string,
): Promise<void> {
  const root = await db.templateRoot.findUnique({
    where: { id: templateRootId },
    select: { pageType: true },
  });

  if (!root) {
    throw new PageTemplateError("NOT_FOUND", "Template not found");
  }

  if (root.pageType !== pageType) {
    throw new PageTemplateError(
      "TYPE_MISMATCH",
      "Template serves a different page type",
    );
  }
}

async function ensureCategoryExists(
  column: AssignmentTargetColumn,
  categoryId: string,
): Promise<void> {
  if (column !== "postCategoryId" && column !== "productCategoryId") {
    throw new PageTemplateError(
      "SCOPE_NOT_ADMITTED",
      "Target column is not a category column",
    );
  }

  const found =
    column === "postCategoryId"
      ? await db.category.findUnique({ where: { id: categoryId } })
      : await db.productCategory.findUnique({ where: { id: categoryId } });

  if (!found) {
    throw new PageTemplateError("NOT_FOUND", "Category not found");
  }
}
