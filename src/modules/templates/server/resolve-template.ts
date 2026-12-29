import "server-only";

import type {
  Prisma,
  TemplatePageType,
  TemplateVersion,
} from "@/generated/prisma";
import { db } from "@/shared/lib/db";

/**
 * Resolve the Page template that renders a dynamic page, implementing
 * ADR-0057's most-specific-first chain: entity → category → type default →
 * fall-through (`null`, the caller keeps the hard-coded view).
 *
 * The whole chain is fetched in one round trip whose `OR` probes at most one
 * index per specificity level (the partial unique indexes of the assignment
 * table), plus at most one lookup of the entity's own categories for a detail
 * page type. A rule whose template has no live version is skipped and the
 * chain falls through — never an error page.
 *
 * Multi-category ties break by the post's editorial category order
 * (`PostCategory.sort`), then by the category slug, exactly as the rules table
 * promises: no priority column, deterministic with no UI.
 */

/** What the dispatcher needs to render: the live version of the winning root. */
export interface ResolvedTemplate {
  templateRootId: string;
  name: string;
  version: number;
  puckData: TemplateVersion["puckData"];
}

const RULE_INCLUDE = {
  template: { include: { liveVersion: true } },
} as const satisfies Prisma.TemplateAssignmentInclude;

type AssignmentRule = Prisma.TemplateAssignmentGetPayload<{
  include: typeof RULE_INCLUDE;
}>;

export async function resolveTemplate(
  pageType: "POST_DETAIL",
  ref: { postRootId: string },
): Promise<ResolvedTemplate | null>;
export async function resolveTemplate(
  pageType: "PRODUCT_DETAIL",
  ref: { productRootId: string },
): Promise<ResolvedTemplate | null>;
export async function resolveTemplate(
  pageType: "POST_CATEGORY_ARCHIVE",
  ref: { postCategoryId: string },
): Promise<ResolvedTemplate | null>;
export async function resolveTemplate(
  pageType: "PRODUCT_CATEGORY_ARCHIVE",
  ref: { productCategoryId: string },
): Promise<ResolvedTemplate | null>;
export async function resolveTemplate(
  pageType: TemplatePageType,
  ref: {
    postRootId?: string;
    productRootId?: string;
    postCategoryId?: string;
    productCategoryId?: string;
  },
): Promise<ResolvedTemplate | null> {
  switch (pageType) {
    case "POST_DETAIL": {
      const postRootId = ref.postRootId;
      if (!postRootId) return null;

      const categoryOrder = await loadPostCategoryOrder(postRootId);
      const rules = await db.templateAssignment.findMany({
        where: {
          pageType,
          OR: [
            { scope: "ENTITY", postRootId },
            ...(categoryOrder.length > 0
              ? [
                  {
                    scope: "CATEGORY",
                    postCategoryId: { in: categoryOrder },
                  } satisfies Prisma.TemplateAssignmentWhereInput,
                ]
              : []),
            { scope: "TYPE_DEFAULT" },
          ],
        },
        include: RULE_INCLUDE,
      });

      return pickWinner(rules, categoryOrder);
    }

    case "PRODUCT_DETAIL": {
      const productRootId = ref.productRootId;
      if (!productRootId) return null;

      const categoryId = await loadProductCategoryId(productRootId);
      const rules = await db.templateAssignment.findMany({
        where: {
          pageType,
          OR: [
            { scope: "ENTITY", productRootId },
            ...(categoryId
              ? [
                  {
                    scope: "CATEGORY",
                    productCategoryId: categoryId,
                  } satisfies Prisma.TemplateAssignmentWhereInput,
                ]
              : []),
            { scope: "TYPE_DEFAULT" },
          ],
        },
        include: RULE_INCLUDE,
      });

      return pickWinner(rules, categoryId ? [categoryId] : []);
    }

    case "POST_CATEGORY_ARCHIVE": {
      const postCategoryId = ref.postCategoryId;
      if (!postCategoryId) return null;

      const rules = await db.templateAssignment.findMany({
        where: {
          pageType,
          // The archive's entity is the category itself, so the ENTITY level
          // is the only scoped level the type admits (ADR-0057).
          OR: [{ scope: "ENTITY", postCategoryId }, { scope: "TYPE_DEFAULT" }],
        },
        include: RULE_INCLUDE,
      });

      return pickWinner(rules, []);
    }

    case "PRODUCT_CATEGORY_ARCHIVE": {
      const productCategoryId = ref.productCategoryId;
      if (!productCategoryId) return null;

      const rules = await db.templateAssignment.findMany({
        where: {
          pageType,
          OR: [
            { scope: "ENTITY", productCategoryId },
            { scope: "TYPE_DEFAULT" },
          ],
        },
        include: RULE_INCLUDE,
      });

      return pickWinner(rules, []);
    }

    default: {
      // The overloads enumerate every page type; a runtime caller reaching
      // this arm passed an unknown value, which resolves to the fall-through.
      const unexpectedType: never = pageType;
      return unexpectedType;
    }
  }
}

/**
 * The post's categories in editorial order: `PostCategory.sort` first, then
 * the category slug. Read from the live version (the one the route renders),
 * falling back to the current draft for an unpublished post.
 */
async function loadPostCategoryOrder(postRootId: string): Promise<string[]> {
  const root = await db.postRoot.findUnique({
    where: { id: postRootId },
    select: {
      liveVersion: {
        select: {
          categories: {
            orderBy: [{ sort: "asc" }, { category: { slug: "asc" } }],
            select: { categoryId: true },
          },
        },
      },
      currentVersion: {
        select: {
          categories: {
            orderBy: [{ sort: "asc" }, { category: { slug: "asc" } }],
            select: { categoryId: true },
          },
        },
      },
    },
  });

  const version = root?.liveVersion ?? root?.currentVersion;
  return (version?.categories ?? []).map(({ categoryId }) => categoryId);
}

/** The product's single category, from the live version or current draft. */
async function loadProductCategoryId(
  productRootId: string,
): Promise<string | null> {
  const root = await db.productRoot.findUnique({
    where: { id: productRootId },
    select: {
      liveVersion: { select: { categoryId: true } },
      currentVersion: { select: { categoryId: true } },
    },
  });

  const version = root?.liveVersion ?? root?.currentVersion;
  return version?.categoryId ?? null;
}

/**
 * Walk the chain over the fetched candidates: the first rule whose template
 * has a live version wins, ordered by level (entity, category, default) and,
 * within the category level, by the entity's own category order.
 */
function pickWinner(
  rules: readonly AssignmentRule[],
  categoryOrder: readonly string[],
): ResolvedTemplate | null {
  const levelOf = (rule: AssignmentRule): number => {
    switch (rule.scope) {
      case "ENTITY":
        return 0;
      case "CATEGORY":
        return 1;
      case "TYPE_DEFAULT":
        return 2;
    }
  };

  // Pair each candidate with its live version up front: a rule without one is
  // skipped by the chain, not an error.
  const liveRules: ReadonlyArray<{
    rule: AssignmentRule;
    live: TemplateVersion;
  }> = rules.flatMap((rule) =>
    rule.template.liveVersion
      ? [{ rule, live: rule.template.liveVersion }]
      : [],
  );

  const winner = liveRules
    .toSorted((a, b) => {
      const byLevel = levelOf(a.rule) - levelOf(b.rule);
      if (byLevel !== 0) return byLevel;

      // Only the category level can hold more than one candidate: the partial
      // unique indexes keep one rule per (type, entity) and one default.
      const byCategory =
        categoryOrder.indexOf(a.rule.postCategoryId ?? "") -
        categoryOrder.indexOf(b.rule.postCategoryId ?? "");
      return byCategory;
    })
    .at(0);

  if (!winner) return null;

  return {
    templateRootId: winner.rule.template.id,
    name: winner.rule.template.name,
    version: winner.live.version,
    puckData: winner.live.puckData,
  };
}
