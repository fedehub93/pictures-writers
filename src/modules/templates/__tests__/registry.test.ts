import { existsSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  TemplateAssignmentScope,
  TemplatePageType,
} from "@/generated/prisma";

import {
  TEMPLATE_PAGE_TYPES,
  TEMPLATE_PAGE_TYPE_REGISTRY,
  type AssignmentTargetColumn,
  type TemplateEntityModel,
} from "../registry";

/** The target column an ENTITY rule uses, derived from the entity's model:
 * the rule targets the page type's own entity, whatever table it lives in. */
const ENTITY_TARGET_COLUMN: Record<TemplateEntityModel, AssignmentTargetColumn> =
  {
    PostRoot: "postRootId",
    ProductRoot: "productRootId",
    Category: "postCategoryId",
    ProductCategory: "productCategoryId",
  };

/** The target column a CATEGORY rule uses, derived from the detail entity's
 * containing term: posts live in post categories, products in product
 * categories. */
const CONTAINING_TERM_COLUMN: Record<"PostRoot" | "ProductRoot", string> = {
  PostRoot: "postCategoryId",
  ProductRoot: "productCategoryId",
};

describe("template page type registry", () => {
  it("keeps its keys in lockstep with the TemplatePageType Prisma enum", () => {
    expect([...TEMPLATE_PAGE_TYPES].sort()).toEqual(
      Object.values(TemplatePageType).sort(),
    );
    expect(Object.keys(TEMPLATE_PAGE_TYPE_REGISTRY).sort()).toEqual(
      [...TEMPLATE_PAGE_TYPES].sort(),
    );
  });

  it("declares a context and at least one route pattern for every page type", () => {
    for (const pageType of TEMPLATE_PAGE_TYPES) {
      const entry = TEMPLATE_PAGE_TYPE_REGISTRY[pageType];

      expect(["detail", "archive"]).toContain(entry.context);
      expect(entry.routePatterns.length).toBeGreaterThan(0);
      for (const pattern of entry.routePatterns) {
        expect(pattern.startsWith("/")).toBe(true);
      }
    }
  });

  it("declares route patterns that exist as public route files", () => {
    for (const pageType of TEMPLATE_PAGE_TYPES) {
      for (const pattern of TEMPLATE_PAGE_TYPE_REGISTRY[pageType]
        .routePatterns) {
        const routeFile = path.join(
          process.cwd(),
          "src/app",
          pattern.replace(/^\//, ""),
          "page.tsx",
        );

        expect(existsSync(routeFile), routeFile).toBe(true);
      }
    }
  });

  it("admits exactly one TYPE_DEFAULT rule, with no target, for every page type", () => {
    for (const pageType of TEMPLATE_PAGE_TYPES) {
      const defaults = TEMPLATE_PAGE_TYPE_REGISTRY[pageType].admittedScopes.filter(
        (admitted) => admitted.scope === "TYPE_DEFAULT",
      );

      expect(defaults, pageType).toHaveLength(1);
      expect(defaults[0]!.target, pageType).toBeNull();
    }
  });

  it("admits ENTITY rules that target the entity's own column", () => {
    for (const pageType of TEMPLATE_PAGE_TYPES) {
      const entry = TEMPLATE_PAGE_TYPE_REGISTRY[pageType];
      const entityRules = entry.admittedScopes.filter(
        (admitted) => admitted.scope === "ENTITY",
      );

      expect(entityRules, pageType).toHaveLength(1);
      expect(entityRules[0]!.target, pageType).toBe(
        ENTITY_TARGET_COLUMN[entry.entityModel],
      );
    }
  });

  it("admits CATEGORY rules only for detail pages, targeting the containing term", () => {
    for (const pageType of TEMPLATE_PAGE_TYPES) {
      const entry = TEMPLATE_PAGE_TYPE_REGISTRY[pageType];
      const categoryRules = entry.admittedScopes.filter(
        (admitted) => admitted.scope === "CATEGORY",
      );

      if (entry.context === "detail") {
        expect(categoryRules, pageType).toHaveLength(1);
        expect(categoryRules[0]!.target, pageType).toBe(
          CONTAINING_TERM_COLUMN[entry.entityModel as "PostRoot" | "ProductRoot"],
        );
      } else {
        // An archive's entity is the term itself, so a CATEGORY rule would
        // duplicate the ENTITY level: never admitted for archives.
        expect(categoryRules, pageType).toHaveLength(0);
      }
    }
  });

  it("uses only scopes the TemplateAssignmentScope Prisma enum knows", () => {
    const knownScopes = Object.values(TemplateAssignmentScope);

    for (const pageType of TEMPLATE_PAGE_TYPES) {
      for (const admitted of TEMPLATE_PAGE_TYPE_REGISTRY[pageType]
        .admittedScopes) {
        expect(knownScopes, pageType).toContain(admitted.scope);
      }
    }
  });
});
