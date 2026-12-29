import { describe, expect, it } from "vitest";

import { formatDate, formatPrice } from "@/shared/lib/format";

import {
  buildPostCategoryArchiveSources,
  buildPostDetailSources,
  buildProductCategoryArchiveSources,
  buildProductDetailSources,
} from "../template-sources";

const PUBLISHED_AT = new Date("2026-12-12T10:00:00Z");
const EBOOK_PUBLISHED_AT = new Date("2025-03-04T00:00:00Z");

function postInput() {
  return {
    slug: "the-shining",
    title: "The Shining",
    description: "A winter hotel",
    publishedAt: PUBLISHED_AT,
    authors: [
      { user: { firstName: "Ada", lastName: "Lovelace" } },
      { user: { firstName: "Grace", lastName: "Hopper" } },
    ],
    categories: [
      { category: { title: "Craft" } },
      { category: { title: "Business" } },
    ],
    tags: [{ title: "Noir" }, { title: "Essay" }],
    imageCover: { url: "/media/the-shining.jpg", altText: "Cover" },
  };
}

describe("post detail sources", () => {
  it("builds every post inventory source with registry formatting and escaping", () => {
    const sources = buildPostDetailSources(postInput());

    expect(sources["post.title"]).toEqual({
      category: "text",
      value: "The Shining",
      html: "The Shining",
    });
    expect(sources["post.description"]?.value).toBe("A winter hotel");
    expect(sources["post.publishedAt"]?.value).toBe(
      formatDate({ date: PUBLISHED_AT }),
    );
    expect(sources["post.publishedAt"]?.value).not.toContain("2026-12-12");
    expect(sources["post.authorNames"]?.value).toBe("Ada Lovelace, Grace Hopper");
    expect(sources["post.categoryTitles"]?.value).toBe("Craft, Business");
    expect(sources["post.tagTitles"]?.value).toBe("Noir, Essay");
    expect(sources["post.cover"]).toEqual({
      category: "image",
      value: { src: "/media/the-shining.jpg", alt: "Cover" },
      html: "/media/the-shining.jpg",
    });
    expect(sources["post.url"]).toEqual({
      category: "url",
      value: "/the-shining/",
      html: "/the-shining/",
    });
    expect(Object.keys(sources).sort()).toEqual(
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

  it("resolves missing post fields to nothing without placeholders", () => {
    const sources = buildPostDetailSources({
      ...postInput(),
      description: null,
      publishedAt: null,
      authors: [],
      categories: [],
      tags: [],
      imageCover: null,
    });

    expect(sources["post.description"]?.value).toBeNull();
    expect(sources["post.publishedAt"]?.value).toBeNull();
    expect(sources["post.authorNames"]?.value).toBeNull();
    expect(sources["post.categoryTitles"]?.value).toBeNull();
    expect(sources["post.tagTitles"]?.value).toBeNull();
    expect(sources["post.cover"]?.value).toBeNull();
    expect(sources["post.cover"]?.html).toBe("");
  });

  it("escapes entity markup for Content-field HTML while keeping plain text inert", () => {
    const sources = buildPostDetailSources({
      ...postInput(),
      title: `<script>alert("x")</script> & more`,
    });

    expect(sources["post.title"]?.value).toBe(
      `<script>alert("x")</script> & more`,
    );
    expect(sources["post.title"]?.html).toBe(
      "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; more",
    );
  });

  it("drops an unsafe cover address instead of whitelisting it", () => {
    const sources = buildPostDetailSources({
      ...postInput(),
      imageCover: { url: "javascript:alert(1)", altText: "Bad" },
    });

    expect(sources["post.cover"]?.value).toBeNull();
    expect(sources["post.cover"]?.html).toBe("");
  });
});

function productInput() {
  return {
    slug: "screenplay-course",
    type: "EBOOK" as const,
    title: "Screenplay Course",
    price: 49,
    discountedPrice: 19.9,
    acquisitionMode: "PAID",
    category: { title: "Ebooks", slug: "ebooks" },
    imageCover: { url: "/media/cover.jpg", altText: "Product cover" },
    gallery: [
      { media: { url: "/media/second.jpg", altText: "Second" }, sort: 2 },
      { media: { url: "/media/first.jpg", altText: "First" }, sort: 1 },
    ],
    metadata: {
      type: "EBOOK",
      edition: "Second",
      publishedAt: EBOOK_PUBLISHED_AT,
      author: { id: "u1", firstName: "Ada", lastName: "Lovelace", imageUrl: "" },
      formats: [
        { type: "pdf", url: "/download/pdf", size: 1, pages: 10 },
        { type: "epub", url: "/download/epub", size: 1, pages: 10 },
      ],
    },
  };
}

describe("product detail sources", () => {
  it("builds every product inventory source with formatted price and sorted gallery", () => {
    const sources = buildProductDetailSources(productInput());

    expect(sources["product.title"]?.value).toBe("Screenplay Course");
    expect(sources["product.price"]?.value).toBe(formatPrice(49));
    expect(sources["product.discountedPrice"]?.value).toBe(formatPrice(19.9));
    expect(sources["product.isFree"]?.value).toBeNull();
    expect(sources["product.categoryTitle"]?.value).toBe("Ebooks");
    expect(sources["product.cover"]?.value).toEqual({
      src: "/media/cover.jpg",
      alt: "Product cover",
    });
    expect(sources["product.firstGalleryImage"]?.value).toEqual({
      src: "/media/first.jpg",
      alt: "First",
    });
    expect(sources["product.url"]?.value).toBe(
      "/shop/ebooks/screenplay-course/",
    );
    expect(sources["product.categoryUrl"]?.value).toBe("/shop/ebooks/");

    expect(sources["product.metadata.edition"]?.value).toBe("Second");
    expect(sources["product.metadata.author"]?.value).toBe("Ada Lovelace");
    expect(sources["product.metadata.publishedAt"]?.value).toBe(
      formatDate({ date: EBOOK_PUBLISHED_AT }),
    );
    expect(sources["product.metadata.formats"]?.value).toBe("PDF, EPUB");
  });

  it("renders the free label only when the acquisition mode is free", () => {
    const sources = buildProductDetailSources({
      ...productInput(),
      acquisitionMode: "FREE",
    });

    expect(sources["product.isFree"]?.value).toBe("Gratuito");
  });

  it("registers metadata sources for the product's own type only", () => {
    const sources = buildProductDetailSources({
      ...productInput(),
      type: "WEBINAR",
      metadata: {
        type: "WEBINAR",
        platform: "Zoom",
        seats: 20,
        lessons: [{ title: "Lesson one", date: "2026-01-01", startTime: "10", endTime: "11" }],
        isOpen: true,
      },
    });

    expect(sources["product.metadata.platform"]?.value).toBe("Zoom");
    expect(sources["product.metadata.seats"]?.value).toBe("20");
    expect(sources["product.metadata.lessons"]?.value).toBe("Lesson one");
    expect(sources["product.metadata.isOpen"]?.value).toBe("Aperto");
    expect(sources["product.metadata.edition"]).toBeUndefined();
  });

  it("returns nothing for metadata of a different type and unsafe addresses", () => {
    const sources = buildProductDetailSources({
      ...productInput(),
      type: "EBOOK",
      metadata: { type: "WEBINAR", platform: "Zoom" },
      imageCover: { url: "javascript:alert(1)", altText: "Bad" },
      category: { title: "Ebooks", slug: "ebooks" },
    });

    expect(sources["product.metadata.edition"]?.value).toBeNull();
    expect(sources["product.cover"]?.value).toBeNull();
  });
});

describe("archive sources", () => {
  it("builds both archive vocabularies with their own base path", () => {
    const category = {
      title: "Craft",
      description: "Writing craft",
      slug: "craft",
    };

    const postSources = buildPostCategoryArchiveSources(category);
    const productSources = buildProductCategoryArchiveSources({
      ...category,
      slug: "ebooks",
    });

    expect(postSources["category.title"]?.value).toBe("Craft");
    expect(postSources["category.description"]?.value).toBe("Writing craft");
    expect(postSources["category.url"]?.value).toBe("/blog/craft/");
    expect(productSources["category.url"]?.value).toBe("/shop/ebooks/");
  });
});
