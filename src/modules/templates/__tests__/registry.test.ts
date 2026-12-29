import { existsSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  ProductType,
  TemplateAssignmentScope,
  TemplatePageType,
} from "@/generated/prisma";

import {
  PRODUCT_DETAIL_DYNAMIC_SOURCES,
  PRODUCT_METADATA_DYNAMIC_SOURCES,
  SETTINGS_DYNAMIC_SOURCE_DEFINITIONS,
  TEMPLATE_PAGE_TYPES,
  TEMPLATE_PAGE_TYPE_REGISTRY,
  TEMPLATE_PRODUCT_TYPES,
  getDynamicSourceDefinitionsForPageType,
  getProductMetadataDynamicSourceDefinitions,
  type AssignmentTargetColumn,
  type DynamicSourceDefinition,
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

  it("keeps product metadata source types in lockstep with the ProductType enum", () => {
    expect([...TEMPLATE_PRODUCT_TYPES].sort()).toEqual(
      Object.values(ProductType).sort(),
    );
    expect(Object.keys(PRODUCT_METADATA_DYNAMIC_SOURCES).sort()).toEqual(
      Object.values(ProductType).sort(),
    );
  });
});

describe("dynamic source inventory", () => {
  const KEY_PATTERN = /^[A-Za-z0-9_][A-Za-z0-9_.-]*$/;

  function expectWellFormedSource(
    source: DynamicSourceDefinition<never, unknown>,
    label: string,
  ) {
    expect(source.key, label).toMatch(KEY_PATTERN);
    expect(source.label.length, source.key).toBeGreaterThan(0);
    expect(["Post", "Product", "Category", "Site"]).toContain(source.group);
    expect(["text", "image", "url"]).toContain(source.category);
    expect(typeof source.formatter, source.key).toBe("function");
    expect(typeof source.escaper, source.key).toBe("function");
  }

  function entitySourcesFor(
    pageType: (typeof TEMPLATE_PAGE_TYPES)[number],
    productType?:
      | (typeof TEMPLATE_PRODUCT_TYPES)[number],
  ): DynamicSourceDefinition<never, unknown>[] {
    const entry = TEMPLATE_PAGE_TYPE_REGISTRY[pageType];
    return [
      ...entry.sources,
      ...(pageType === "PRODUCT_DETAIL" && productType
        ? getProductMetadataDynamicSourceDefinitions(productType)
        : []),
    ];
  }

  it("declares the post detail inventory keys", () => {
    expect(
      entitySourcesFor("POST_DETAIL")
        .map((source) => source.key)
        .sort(),
    ).toEqual(
      [
        "post.authorNames",
        "post.categoryTitles",
        "post.cover",
        "post.description",
        "post.publishedAt",
        "post.tagTitles",
        "post.title",
        "post.url",
      ].sort(),
    );
  });

  it("declares the product detail inventory keys including metadata per type", () => {
    const baseKeys = Object.keys(PRODUCT_DETAIL_DYNAMIC_SOURCES).map(
      (name) =>
        PRODUCT_DETAIL_DYNAMIC_SOURCES[
          name as keyof typeof PRODUCT_DETAIL_DYNAMIC_SOURCES
        ].key,
    );

    expect(baseKeys.sort()).toEqual(
      [
        "product.categoryTitle",
        "product.categoryUrl",
        "product.cover",
        "product.discountedPrice",
        "product.firstGalleryImage",
        "product.isFree",
        "product.price",
        "product.title",
        "product.url",
      ].sort(),
    );

    for (const productType of TEMPLATE_PRODUCT_TYPES) {
      const metadataSources = getProductMetadataDynamicSourceDefinitions(productType);
      expect(metadataSources.length, productType).toBeGreaterThan(0);
      for (const source of metadataSources) {
        expect(source.key).toMatch(/^product\.metadata\./);
        expectWellFormedSource(source, `${productType}:${source.key}`);
      }
    }

    expect(
      entitySourcesFor("PRODUCT_DETAIL", "EBOOK").map((source) => source.key),
    ).toEqual(
      expect.arrayContaining([
        "product.metadata.edition",
        "product.metadata.author",
        "product.metadata.publishedAt",
        "product.metadata.formats",
      ]),
    );
  });

  it("declares the archive inventory keys for both archive page types", () => {
    for (const pageType of [
      "POST_CATEGORY_ARCHIVE",
      "PRODUCT_CATEGORY_ARCHIVE",
    ] as const) {
      expect(
        entitySourcesFor(pageType)
          .map((source) => source.key)
          .sort(),
      ).toEqual(
        ["category.description", "category.title", "category.url"].sort(),
      );
    }
  });

  it("declares every fixed settings source plus social channel sources", () => {
    expect(
      SETTINGS_DYNAMIC_SOURCE_DEFINITIONS.map((source) => source.key).sort(),
    ).toEqual(
      [
        "settings.contactEmail",
        "settings.logoUrl",
        "settings.organizationAddress",
        "settings.organizationFounder",
        "settings.organizationFoundingDate",
        "settings.organizationName",
        "settings.siteName",
        "settings.siteUrl",
      ].sort(),
    );

    const vocabulary = getDynamicSourceDefinitionsForPageType("POST_DETAIL", {
      socials: [
        { key: "YOUTUBE", url: "https://youtube.com/@example" },
        { key: "INSTAGRAM", url: " " },
      ],
    });

    expect(vocabulary.map((source) => source.key)).toContain(
      "settings.social.youtube",
    );
    expect(vocabulary.map((source) => source.key)).not.toContain(
      "settings.social.instagram",
    );
  });

  it("gives every declared source a formatter and an escaper, with unique keys per vocabulary", () => {
    const vocabularies: DynamicSourceDefinition<never, unknown>[][] = [
      ...TEMPLATE_PAGE_TYPES.map((pageType) => entitySourcesFor(pageType)),
      ...TEMPLATE_PRODUCT_TYPES.map((productType) =>
        entitySourcesFor("PRODUCT_DETAIL", productType),
      ),
      [...SETTINGS_DYNAMIC_SOURCE_DEFINITIONS],
    ];

    for (const vocabulary of vocabularies) {
      const keys = vocabulary.map((source) => source.key);
      expect(new Set(keys).size, keys.join(", ")).toBe(keys.length);
      for (const source of vocabulary) {
        expectWellFormedSource(source, source.key);
      }
    }
  });
});
