import {
  formatLocalizedDate,
  formatPriceValue,
} from "@/modules/templates/lib/dynamic-formatters";
import type {
  DynamicSourceCategory,
  DynamicSourceEscaper,
} from "@/modules/templates/lib/dynamic-sources";

/**
 * One Dynamic source a page type or the shared settings block offers
 * (ADR-0057/0059): its closed-grammar key, the compatibility category that
 * decides which fields the picker offers it in, the formatter fixed in the
 * registry, and the escaper used when the value lands in Content-field HTML.
 * The v1 source inventory attaches its entries to page types when its ticket
 * lands.
 */
export type DynamicSourceDefinition<TValue = unknown> = {
  key: string;
  category: DynamicSourceCategory;
  formatter: (value: TValue) => string | null;
  escaper: DynamicSourceEscaper;
};

/**
 * The formatters the registry fixes per source (ADR-0058): dates are
 * localized, prices formatted, never left to the block consuming the value.
 */
export const DYNAMIC_SOURCE_FORMATTERS = {
  localizedDate: formatLocalizedDate,
  price: formatPriceValue,
} as const;

/**
 * Page types supported by the data model. Kept in sync with the
 * `TemplatePageType` Prisma enum, which requires a migration to extend; the
 * contract test asserts the two never drift apart.
 */
export const TEMPLATE_PAGE_TYPES = [
  "POST_DETAIL",
  "PRODUCT_DETAIL",
  "POST_CATEGORY_ARCHIVE",
  "PRODUCT_CATEGORY_ARCHIVE",
] as const;

export type TemplatePageTypeValue = (typeof TEMPLATE_PAGE_TYPES)[number];

/**
 * The Prisma model the page type's entity lives in. Detail types read a
 * post/product root; archive types read the taxonomy term whose listing they
 * render. A future page type (a tag archive) adds one value here plus its own
 * nullable target column — the scope vocabulary does not change.
 */
export type TemplateEntityModel =
  | "PostRoot"
  | "ProductRoot"
  | "Category"
  | "ProductCategory";

/**
 * How the page presents its entity: a `detail` page renders one entity, an
 * `archive` renders the listing of one term.
 */
export type TemplatePageContext = "detail" | "archive";

/**
 * The nullable target columns of `TemplateAssignment`. The page type and the
 * scope pick the meaningful one; a rule sets exactly one of them, and a
 * `TYPE_DEFAULT` rule sets none. The names mirror the Prisma columns.
 */
export type AssignmentTargetColumn =
  | "postCategoryId"
  | "productCategoryId"
  | "postRootId"
  | "productRootId";

/**
 * One scope a rule for the page type may carry, with the target column that
 * scope writes. `CATEGORY` rules target a taxonomy term containing a detail
 * page's entity; `ENTITY` rules target the page type's own entity, whatever
 * table it lives in — a post/product root for a detail, the category itself
 * for an archive. An archive therefore never admits `CATEGORY`: its entity is
 * the term, so the level would duplicate `ENTITY`.
 */
export type AdmittedAssignmentScope =
  | { scope: "TYPE_DEFAULT"; target: null }
  | { scope: "CATEGORY" | "ENTITY"; target: AssignmentTargetColumn };

/** One page type's declaration: everything the assignment engine, the Puck
 * configuration and the revalidation scopes read. The dynamic-source entries
 * join this entry with the source-inventory ticket. */
export type TemplatePageTypeEntry = {
  entityModel: TemplateEntityModel;
  context: TemplatePageContext;
  /** Route patterns revalidated when a template of this type publishes,
   * unpublishes or is reassigned, in `revalidatePath` route-pattern form. */
  routePatterns: readonly string[];
  admittedScopes: readonly AdmittedAssignmentScope[];
};

/**
 * The code-defined registry of page types (ADR-0057). Page types are never
 * created at runtime: adding one is an enum value in `prisma/schema.prisma`,
 * an entry here, and at most one nullable target column — carried by the
 * migration the new page type needs anyway.
 */
export const TEMPLATE_PAGE_TYPE_REGISTRY: Record<
  TemplatePageTypeValue,
  TemplatePageTypeEntry
> = {
  POST_DETAIL: {
    entityModel: "PostRoot",
    context: "detail",
    // The page-then-post catch-all is the route the post detail renders on.
    routePatterns: ["/(home)/(routes)/[...slug]"],
    admittedScopes: [
      { scope: "TYPE_DEFAULT", target: null },
      { scope: "CATEGORY", target: "postCategoryId" },
      { scope: "ENTITY", target: "postRootId" },
    ],
  },
  PRODUCT_DETAIL: {
    entityModel: "ProductRoot",
    context: "detail",
    routePatterns: ["/(home)/(routes)/shop/[categorySlug]/[productSlug]"],
    admittedScopes: [
      { scope: "TYPE_DEFAULT", target: null },
      { scope: "CATEGORY", target: "productCategoryId" },
      { scope: "ENTITY", target: "productRootId" },
    ],
  },
  POST_CATEGORY_ARCHIVE: {
    entityModel: "Category",
    context: "archive",
    // `/blog/<category-slug>/` is served by the blog slug route, which also
    // renders tag archives and pagination on the same route file.
    routePatterns: ["/(home)/(routes)/blog/[slug]"],
    admittedScopes: [
      { scope: "TYPE_DEFAULT", target: null },
      { scope: "ENTITY", target: "postCategoryId" },
    ],
  },
  PRODUCT_CATEGORY_ARCHIVE: {
    entityModel: "ProductCategory",
    context: "archive",
    routePatterns: ["/(home)/(routes)/shop/[categorySlug]"],
    admittedScopes: [
      { scope: "TYPE_DEFAULT", target: null },
      { scope: "ENTITY", target: "productCategoryId" },
    ],
  },
};

/** The two taxonomy target columns of `TemplateAssignment`. */
const CATEGORY_TARGET_COLUMNS: readonly AssignmentTargetColumn[] = [
  "postCategoryId",
  "productCategoryId",
];

/**
 * The scope and target column a page type's category overrides ride on:
 * `CATEGORY` for a detail type (the term containing its entity), `ENTITY` for
 * an archive (the term is the entity). Derived from the registry declaration
 * itself — the same pairing the database CHECK enforces — so the assignment
 * writer and the admin list can never invent a pairing the schema rejects.
 * Returns `null` for a page type that admits no category level.
 */
export function getCategoryAssignmentScope(
  pageType: TemplatePageTypeValue,
): { scope: "CATEGORY" | "ENTITY"; target: AssignmentTargetColumn } | null {
  for (const admitted of TEMPLATE_PAGE_TYPE_REGISTRY[pageType].admittedScopes) {
    if (
      admitted.target !== null &&
      CATEGORY_TARGET_COLUMNS.includes(admitted.target)
    ) {
      return admitted;
    }
  }

  return null;
}
