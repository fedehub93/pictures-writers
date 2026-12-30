import { describe, expect, it } from "vitest";

import type { TemplatePageTypeValue } from "@/modules/templates/registry";
import { editorComponentConfigs, config as pageEditorConfig } from "../config";
import { renderComponentConfigs } from "../render-config";
import { getTemplateEditorConfig } from "../template/editor-config";

const PAGE_TYPES: readonly TemplatePageTypeValue[] = [
  "POST_DETAIL",
  "PRODUCT_DETAIL",
  "POST_CATEGORY_ARCHIVE",
  "PRODUCT_CATEGORY_ARCHIVE",
];

function offeredNames(config: ReturnType<typeof getTemplateEditorConfig>) {
  return Object.values(config.categories ?? {}).flatMap(
    (category) => category.components ?? [],
  );
}

describe("template palettes", () => {
  it("keeps Products out of the POST_DETAIL palette while leaving it on Pages and other templates", () => {
    const postDetail = getTemplateEditorConfig("POST_DETAIL");

    expect(offeredNames(postDetail)).not.toContain("Products");

    for (const pageType of [
      "PRODUCT_DETAIL",
      "POST_CATEGORY_ARCHIVE",
      "PRODUCT_CATEGORY_ARCHIVE",
    ] as const) {
      const config = getTemplateEditorConfig(pageType);
      expect(offeredNames(config), pageType).toContain("Products");
    }

    expect(pageEditorConfig.components.Products).toBeDefined();
    expect(offeredNames(pageEditorConfig as typeof postDetail)).toContain(
      "Products",
    );
    expect(editorComponentConfigs.Products).toBeDefined();
    expect(renderComponentConfigs.Products).toBeDefined();
  });

  it("offers ProductGallery only on PRODUCT_DETAIL and keeps it renderable for stored documents", () => {
    const productDetail = getTemplateEditorConfig("PRODUCT_DETAIL");

    expect(offeredNames(productDetail)).toContain("ProductGallery");

    for (const pageType of [
      "POST_DETAIL",
      "POST_CATEGORY_ARCHIVE",
      "PRODUCT_CATEGORY_ARCHIVE",
    ] as const) {
      const config = getTemplateEditorConfig(pageType);
      expect(offeredNames(config), pageType).not.toContain("ProductGallery");
    }

    expect(editorComponentConfigs.ProductGallery).toBeDefined();
    expect(renderComponentConfigs.ProductGallery).toBeDefined();
  });

  it("keeps Products and ProductGallery in every template component map so stored documents still render", () => {
    for (const pageType of PAGE_TYPES) {
      const config = getTemplateEditorConfig(pageType);
      expect(config.components.Products, pageType).toBeDefined();
      expect(config.components.ProductGallery, pageType).toBeDefined();
    }
  });

  it("keeps Reviews on every template palette and on Pages", () => {
    for (const pageType of PAGE_TYPES) {
      const config = getTemplateEditorConfig(pageType);
      expect(config.components.Reviews, pageType).toBeDefined();
      expect(offeredNames(config), pageType).toContain("Reviews");
    }

    expect(pageEditorConfig.components.Reviews).toBeDefined();
  });

  it("offers the post detail and product detail exclusive blocks only in their own palettes", () => {
    const postDetail = getTemplateEditorConfig("POST_DETAIL");
    const productDetail = getTemplateEditorConfig("PRODUCT_DETAIL");

    for (const name of ["PostBody", "LatestPosts", "Reviews", "WidgetSidebar"]) {
      for (const pageType of PAGE_TYPES) {
        expect(offeredNames(getTemplateEditorConfig(pageType)), pageType).toContain(
          name,
        );
      }
    }

    for (const name of ["PostTerms", "AuthorBox", "Newsletter"]) {
      expect(offeredNames(postDetail), name).toContain(name);
      for (const pageType of PAGE_TYPES.filter(
        (pageType) => pageType !== "POST_DETAIL",
      )) {
        expect(offeredNames(getTemplateEditorConfig(pageType)), pageType).not.toContain(
          name,
        );
      }
    }

    for (const name of ["ActionButton", "ProductGallery"]) {
      expect(offeredNames(productDetail), name).toContain(name);
      for (const pageType of PAGE_TYPES.filter(
        (pageType) => pageType !== "PRODUCT_DETAIL",
      )) {
        expect(offeredNames(getTemplateEditorConfig(pageType)), pageType).not.toContain(
          name,
        );
      }
    }
  });
});
