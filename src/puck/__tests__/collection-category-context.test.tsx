// @vitest-environment happy-dom
import type { CustomField, Metadata } from "@puckeditor/core";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { LatestPostsContentField } from "../blocks/LatestPosts/field";
import { ProductsContentField } from "../blocks/Products/field";
import { PuckMetadataProvider } from "../metadata-context";

const postsField = LatestPostsContentField as CustomField<Record<string, unknown>>;
const productsField = ProductsContentField as CustomField<Record<string, unknown>>;

function renderField(
  field: CustomField<Record<string, unknown>>,
  metadata: Metadata,
) {
  return renderToStaticMarkup(
    <PuckMetadataProvider value={metadata}>
      {field.render({
        field,
        name: "content",
        id: "content",
        value: {},
        onChange: () => undefined,
      })}
    </PuckMetadataProvider>,
  );
}

describe("collection category field in archive templates", () => {
  it("offers the category select on normal pages and detail templates", () => {
    for (const field of [postsField, productsField]) {
      const html = renderField(field, { collections: {} });

      expect(html).toContain('id="categorySlug"');
      expect(html).not.toContain("Listing driven by the page category");
      expect(html).not.toContain("Not shown on this archive");
    }
  });

  it("replaces the select with the page category context on a matching archive", () => {
    const metadata: Metadata = {
      template: {
        category: { kind: "post", slug: "craft", title: "Craft" },
      },
    };

    const postsHtml = renderField(postsField, metadata);
    expect(postsHtml).not.toContain('id="categorySlug"');
    expect(postsHtml).toContain("Listing driven by the page category: Craft.");

    const productsHtml = renderField(productsField, metadata);
    expect(productsHtml).not.toContain('id="categorySlug"');
    expect(productsHtml).toContain("Not shown on this archive");
    expect(productsHtml).toContain("Craft");
    expect(productsHtml).toContain("does not feed product listings.");
  });

  it("replaces the select with the page category context on a product archive", () => {
    const metadata: Metadata = {
      template: {
        category: { kind: "product", slug: "ebooks", title: "Ebooks" },
      },
    };

    const productsHtml = renderField(productsField, metadata);
    expect(productsHtml).not.toContain('id="categorySlug"');
    expect(productsHtml).toContain(
      "Listing driven by the page category: Ebooks.",
    );

    const postsHtml = renderField(postsField, metadata);
    expect(postsHtml).not.toContain('id="categorySlug"');
    expect(postsHtml).toContain("Not shown on this archive");
    expect(postsHtml).toContain("Ebooks");
    expect(postsHtml).toContain("does not feed post listings.");
  });
});
