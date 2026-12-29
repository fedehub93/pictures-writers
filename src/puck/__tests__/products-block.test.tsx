// @vitest-environment happy-dom
import type { Metadata, PuckContext } from "@puckeditor/core";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { LatestProduct } from "@/modules/shop/products/lib/latest-products";

import { config as pageEditorConfig } from "../config";
import { PRODUCTS_COLLECTION } from "../blocks/Products/defaults";
import { renderProductsBlock } from "../blocks/Products/render";
import type { ProductsContent } from "../blocks/Products/types";

const PUCK: PuckContext = {
  renderDropZone: () => null,
  metadata: {},
  isEditing: true,
  dragRef: null,
};

function product({
  title,
  slug,
  category,
}: {
  title: string;
  slug: string;
  category: { title: string; slug: string };
}): LatestProduct {
  return {
    id: `version-${slug}`,
    rootId: `root-${slug}`,
    slug,
    title,
    category,
    imageCover: null,
    price: 49,
    discountedPrice: null,
    metadata: null,
  };
}

const CRAFT = { title: "Craft", slug: "craft" };
const BUSINESS = { title: "Business", slug: "business" };

const PRODUCTS: LatestProduct[] = [
  product({ title: "Newer product", slug: "newer-product", category: BUSINESS }),
  product({ title: "Older product", slug: "older-product", category: CRAFT }),
];

function publicMarkup(
  content: ProductsContent,
  items: LatestProduct[] = PRODUCTS,
  options?: {
    categorySlugOverride?: string | null;
    layout?: Record<string, unknown>;
  },
) {
  return renderToStaticMarkup(
    <>
      {renderProductsBlock({
        content,
        styles: options?.layout
          ? { base: { layout: options.layout } }
          : undefined,
        items,
        categorySlugOverride: options?.categorySlugOverride,
        editing: false,
      })}
    </>,
  );
}

function editorMarkup(content: ProductsContent, metadata: Metadata = {}) {
  const render = pageEditorConfig.components.Products.render as (
    props: Record<string, unknown>,
  ) => React.ReactNode;

  return renderToStaticMarkup(
    render({
      id: "products",
      content,
      puck: { ...PUCK, metadata },
    }),
  );
}

describe("Products block", () => {
  it("renders the requested limit with the newest product first", () => {
    const one = publicMarkup({ limit: 1 });
    const two = publicMarkup({ limit: 2 });

    expect(one).toContain("Newer product");
    expect(one).not.toContain("Older product");
    expect(two).toContain("Newer product");
    expect(two).toContain("Older product");
    expect(two.indexOf("Newer product")).toBeLessThan(
      two.indexOf("Older product"),
    );
  });

  it("filters the collection by one category", () => {
    const craftOnly = publicMarkup({ limit: 12, categorySlug: "craft" });

    expect(craftOnly).toContain("Older product");
    expect(craftOnly).not.toContain("Newer product");
  });

  it("lists the archive category instead of the authored filter", () => {
    const markup = publicMarkup(
      { limit: 12, categorySlug: "business" },
      PRODUCTS,
      { categorySlugOverride: "craft" },
    );

    expect(markup).toContain("Older product");
    expect(markup).not.toContain("Newer product");
  });

  it("renders nothing publicly when the collection is empty", () => {
    expect(publicMarkup({ limit: 3 }, [])).toBe("");
  });

  it("keeps an empty collection selectable in the canvas", () => {
    const canvas = editorMarkup({ limit: 3 }, metadata());

    expect(canvas).toContain("No published products yet.");
  });

  it("previews the server snapshot from Puck metadata", () => {
    const canvas = editorMarkup({ limit: 1 }, metadata(PRODUCTS));

    expect(canvas).toContain("Newer product");
    expect(canvas).not.toContain("Older product");
  });

  it("previews the archive category from template metadata in the canvas", () => {
    const canvas = editorMarkup(
      { limit: 12, categorySlug: "business" },
      {
        ...metadata(PRODUCTS),
        template: {
          category: { kind: "product", slug: "craft", title: "Craft" },
        },
      },
    );

    expect(canvas).toContain("Older product");
    expect(canvas).not.toContain("Newer product");
  });

  it("stays empty on a post archive in the canvas", () => {
    const canvas = editorMarkup(
      { limit: 12 },
      {
        ...metadata(PRODUCTS),
        template: {
          category: { kind: "post", slug: "craft", title: "Craft" },
        },
      },
    );

    expect(canvas).toContain("No published products yet.");
    expect(canvas).not.toContain("Newer product");
    expect(canvas).not.toContain("Older product");
  });

  it("applies the same markup in the canvas and on the page", () => {
    const canvas = editorMarkup({ limit: 2 }, metadata(PRODUCTS));
    const page = publicMarkup({ limit: 2 });

    expect(page).toBe(canvas);
  });

  it("applies the CSS ID and the base responsive grid to the block root", () => {
    const markup = publicMarkup({ limit: 12 }, PRODUCTS, {
      layout: { cssId: "#Latest-Products" },
    });

    expect(markup).toContain('id="latest-products"');
    expect(markup).toContain("--disp-d:grid");
    expect(markup).toContain("puck-block-root");
  });
});

function metadata(items: LatestProduct[] = []): Metadata {
  return {
    collections: {
      [PRODUCTS_COLLECTION]: {
        items,
        options: { categories: [CRAFT, BUSINESS] },
      },
    },
  };
}
