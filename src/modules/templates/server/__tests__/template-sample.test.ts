import { randomUUID } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  AdItemSourceType,
  AdLayoutType,
  AdPositionPlacement,
  AdPositionReference,
  ContentStatus,
  ProductAcquisitionMode,
  ProductType,
} from "@/generated/prisma";
import { db } from "@/shared/lib/db";

import { loadTemplateSample } from "../template-sample";

const created = {
  postRoots: [] as string[],
  productRoots: [] as string[],
  productCategories: [] as string[],
  categories: [] as string[],
  tags: [] as string[],
  media: [] as string[],
  forms: [] as string[],
  adCampaigns: [] as string[],
  users: [] as string[],
};

function unique(prefix: string) {
  return `${prefix}-${randomUUID().slice(0, 8)}`;
}

async function createPost({
  title,
  firstPublishedAt,
  published = true,
  bodyText = `${title} body`,
}: {
  title: string;
  firstPublishedAt: Date;
  published?: boolean;
  bodyText?: string;
}) {
  const root = await db.postRoot.create({
    data: {
      slug: unique("post"),
      firstPublishedAt: published ? firstPublishedAt : null,
    },
  });
  created.postRoots.push(root.id);

  const version = await db.postVersion.create({
    data: {
      rootId: root.id,
      version: 1,
      title,
      status: published ? ContentStatus.PUBLISHED : ContentStatus.DRAFT,
      publishedAt: published ? firstPublishedAt : null,
      description: `${title} description`,
      tiptapBodyData: {
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [{ type: "text", text: bodyText }],
          },
        ],
      },
    },
  });

  await db.postRoot.update({
    where: { id: root.id },
    data: {
      currentVersionId: version.id,
      ...(published ? { liveVersionId: version.id } : {}),
    },
  });

  return { id: root.id, slug: root.slug, versionId: version.id };
}

async function createProduct({
  title,
  firstPublishedAt,
  published = true,
  type = ProductType.EBOOK,
  categoryId,
}: {
  title: string;
  firstPublishedAt: Date;
  published?: boolean;
  type?: ProductType;
  categoryId: string;
}) {
  const root = await db.productRoot.create({
    data: {
      slug: unique("product"),
      type,
      firstPublishedAt: published ? firstPublishedAt : null,
    },
  });
  created.productRoots.push(root.id);

  const version = await db.productVersion.create({
    data: {
      rootId: root.id,
      version: 1,
      title,
      status: published ? ContentStatus.PUBLISHED : ContentStatus.DRAFT,
      publishedAt: published ? firstPublishedAt : null,
      categoryId,
      price: 49,
      acquisitionMode: ProductAcquisitionMode.PAID,
      tiptapDescription: {
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [{ type: "text", text: `${title} description` }],
          },
        ],
      },
      metadata:
        type === ProductType.EBOOK
          ? {
              type: "EBOOK",
              edition: `${title} edition`,
              publishedAt: null,
              author: null,
              formats: [],
            }
          : { type: "WEBINAR", platform: "Zoom", seats: 1, lessons: [], isOpen: true },
    },
  });

  await db.productRoot.update({
    where: { id: root.id },
    data: {
      currentVersionId: version.id,
      ...(published ? { liveVersionId: version.id } : {}),
    },
  });

  return { id: root.id, slug: root.slug, versionId: version.id };
}

async function createProductCategory(title: string, createdAt: Date) {
  const category = await db.productCategory.create({
    data: { title, slug: unique("shop"), createdAt },
  });
  created.productCategories.push(category.id);
  return category;
}

beforeEach(() => {
  created.postRoots.length = 0;
  created.productRoots.length = 0;
  created.productCategories.length = 0;
  created.categories.length = 0;
  created.tags.length = 0;
  created.media.length = 0;
  created.forms.length = 0;
  created.adCampaigns.length = 0;
  created.users.length = 0;
});

afterEach(async () => {
  if (created.postRoots.length > 0) {
    await db.postRoot.deleteMany({ where: { id: { in: created.postRoots } } });
  }
  if (created.productRoots.length > 0) {
    await db.productRoot.deleteMany({
      where: { id: { in: created.productRoots } },
    });
  }
  if (created.productCategories.length > 0) {
    await db.productCategory.deleteMany({
      where: { id: { in: created.productCategories } },
    });
  }
  if (created.categories.length > 0) {
    await db.category.deleteMany({ where: { id: { in: created.categories } } });
  }
  if (created.tags.length > 0) {
    await db.tag.deleteMany({ where: { id: { in: created.tags } } });
  }
  if (created.media.length > 0) {
    await db.media.deleteMany({ where: { id: { in: created.media } } });
  }
  if (created.forms.length > 0) {
    await db.form.deleteMany({ where: { id: { in: created.forms } } });
  }
  if (created.adCampaigns.length > 0) {
    await db.adCampaign.deleteMany({
      where: { id: { in: created.adCampaigns } },
    });
  }
  if (created.users.length > 0) {
    await db.user.deleteMany({ where: { id: { in: created.users } } });
  }
});

describe("loadTemplateSample", () => {
  it("defaults the post detail sample to the most recently published post", async () => {
    const older = await createPost({
      title: "Older post",
      firstPublishedAt: new Date("2025-01-01T00:00:00Z"),
    });
    const newer = await createPost({
      title: "Newer post",
      firstPublishedAt: new Date("2025-06-01T00:00:00Z"),
      bodyText: "Newer body marker",
    });
    await createPost({
      title: "Draft post",
      firstPublishedAt: new Date("2026-01-01T00:00:00Z"),
      published: false,
    });

    const sample = await loadTemplateSample("POST_DETAIL");

    expect(sample.selected).toEqual({ id: newer.id, title: "Newer post" });
    expect(sample.options.map((option) => option.title)).toContain("Older post");
    expect(sample.options.map((option) => option.title)).not.toContain(
      "Draft post",
    );
    expect(sample.entitySources["post.title"]?.value).toBe("Newer post");
    expect(sample.body).toBeTruthy();
    expect(JSON.stringify(sample.body)).toContain("Newer body marker");
    expect(sample.postCategories).toEqual([]);
    expect(sample.post).toEqual({ tags: [], categories: [], authors: [] });

    const picked = await loadTemplateSample("POST_DETAIL", older.id);
    expect(picked.selected).toEqual({ id: older.id, title: "Older post" });
    expect(picked.entitySources["post.title"]?.value).toBe("Older post");
  });

  it("carries the sample post categories for the sidebar widget filter", async () => {
    const category = await db.category.create({
      data: { title: `Sidebar ${unique("cat")}`, slug: unique("cat") },
    });
    created.categories.push(category.id);
    const tag = await db.tag.create({
      data: { title: `Sample tag ${unique("tag")}`, slug: unique("tag") },
    });
    created.tags.push(tag.id);
    const root = await db.postRoot.create({
      data: { slug: unique("post"), firstPublishedAt: new Date("2025-01-01T00:00:00Z") },
    });
    created.postRoots.push(root.id);
    const version = await db.postVersion.create({
      data: {
        rootId: root.id,
        version: 1,
        title: "Categorized sample post",
        status: ContentStatus.PUBLISHED,
        publishedAt: new Date("2025-01-01T00:00:00Z"),
        categories: { create: { categoryId: category.id, sort: 0 } },
        tags: { connect: { id: tag.id } },
      },
    });
    await db.postRoot.update({
      where: { id: root.id },
      data: { currentVersionId: version.id, liveVersionId: version.id },
    });

    const sample = await loadTemplateSample("POST_DETAIL");

    expect(sample.postCategories).toEqual([
      { category: { id: category.id } },
    ]);
    expect(sample.post).toEqual({
      tags: [{ title: tag.title, slug: tag.slug }],
      categories: [{ title: category.title, slug: category.slug }],
      authors: [],
    });
  });

  it("carries the sample post's authors in editorial order with their profile fields", async () => {
    const firstUser = await db.user.create({
      data: {
        firstName: "Ada",
        lastName: "Lovelace",
        bio: "First editorial author",
        imageUrl: "/media/ada.jpg",
        email: `${unique("author")}@example.test`,
      },
    });
    const secondUser = await db.user.create({
      data: {
        firstName: "Grace",
        lastName: "Hopper",
        bio: "Second editorial author",
        imageUrl: "/media/grace.jpg",
        email: `${unique("author")}@example.test`,
      },
    });
    created.users.push(firstUser.id, secondUser.id);
    const root = await db.postRoot.create({
      data: {
        slug: unique("post"),
        firstPublishedAt: new Date("2025-01-01T00:00:00Z"),
      },
    });
    created.postRoots.push(root.id);
    const version = await db.postVersion.create({
      data: {
        rootId: root.id,
        version: 1,
        title: "Authored sample post",
        status: ContentStatus.PUBLISHED,
        publishedAt: new Date("2025-01-01T00:00:00Z"),
        authors: {
          create: [
            { userId: secondUser.id, sort: 1 },
            { userId: firstUser.id, sort: 0 },
          ],
        },
      },
    });
    await db.postRoot.update({
      where: { id: root.id },
      data: { currentVersionId: version.id, liveVersionId: version.id },
    });

    const sample = await loadTemplateSample("POST_DETAIL");

    expect(sample.post?.authors).toEqual([
      {
        firstName: "Ada",
        lastName: "Lovelace",
        bio: "First editorial author",
        imageUrl: "/media/ada.jpg",
      },
      {
        firstName: "Grace",
        lastName: "Hopper",
        bio: "Second editorial author",
        imageUrl: "/media/grace.jpg",
      },
    ]);
  });

  it("falls back to the default sample when the URL pick is unknown or unpublished", async () => {
    const newer = await createPost({
      title: "Default post",
      firstPublishedAt: new Date("2025-06-01T00:00:00Z"),
    });
    await createPost({
      title: "Draft picked post",
      firstPublishedAt: new Date("2026-01-01T00:00:00Z"),
      published: false,
    });

    const sample = await loadTemplateSample("POST_DETAIL", "missing-id");

    expect(sample.selected).toEqual({ id: newer.id, title: "Default post" });
  });

  it("defaults the product detail sample to the most recent published product and picks metadata by type", async () => {
    const category = await createProductCategory("Ebooks", new Date());
    const older = await createProduct({
      title: "Older ebook",
      firstPublishedAt: new Date("2025-01-01T00:00:00Z"),
      categoryId: category.id,
    });
    const newer = await createProduct({
      title: "Newer ebook",
      firstPublishedAt: new Date("2025-06-01T00:00:00Z"),
      categoryId: category.id,
    });
    await createProduct({
      title: "Draft ebook",
      firstPublishedAt: new Date("2026-01-01T00:00:00Z"),
      published: false,
      categoryId: category.id,
    });
    await createProduct({
      title: "Affiliate product",
      firstPublishedAt: new Date("2026-02-01T00:00:00Z"),
      type: ProductType.AFFILIATE,
      categoryId: category.id,
    });

    const sample = await loadTemplateSample("PRODUCT_DETAIL");

    expect(sample.selected).toEqual({ id: newer.id, title: "Newer ebook" });
    expect(sample.entitySources["product.title"]?.value).toBe("Newer ebook");
    expect(sample.entitySources["product.metadata.edition"]?.value).toBe(
      "Newer ebook edition",
    );
    expect(sample.entitySources["product.metadata.platform"]).toBeUndefined();
    expect(sample.body).toBeTruthy();

    const picked = await loadTemplateSample("PRODUCT_DETAIL", older.id);
    expect(picked.entitySources["product.title"]?.value).toBe("Older ebook");
  });

  it("defaults archive samples to the most recent category and honours the URL pick", async () => {
    const older = await db.category.create({
      data: {
        title: "Older category",
        slug: unique("cat"),
        createdAt: new Date("2025-01-01T00:00:00Z"),
      },
    });
    created.categories.push(older.id);
    const newer = await db.category.create({
      data: {
        title: "Newer category",
        slug: unique("cat"),
        createdAt: new Date("2025-06-01T00:00:00Z"),
      },
    });
    created.categories.push(newer.id);

    const sample = await loadTemplateSample("POST_CATEGORY_ARCHIVE");
    expect(sample.selected).toEqual({ id: newer.id, title: "Newer category" });
    expect(sample.entitySources["category.title"]?.value).toBe(
      "Newer category",
    );

    const picked = await loadTemplateSample("POST_CATEGORY_ARCHIVE", older.id);
    expect(picked.selected).toEqual({ id: older.id, title: "Older category" });
    expect(picked.entitySources["category.title"]?.value).toBe(
      "Older category",
    );
  });

  it("defaults the product category archive sample to the most recent category", async () => {
    const older = await createProductCategory(
      "Older shop",
      new Date("2025-01-01T00:00:00Z"),
    );
    const newer = await createProductCategory(
      "Newer shop",
      new Date("2025-06-01T00:00:00Z"),
    );

    const sample = await loadTemplateSample("PRODUCT_CATEGORY_ARCHIVE");
    expect(sample.selected).toEqual({ id: newer.id, title: "Newer shop" });
    expect(sample.entitySources["category.url"]?.value).toBe(
      `/shop/${newer.slug}/`,
    );

    const picked = await loadTemplateSample(
      "PRODUCT_CATEGORY_ARCHIVE",
      older.id,
    );
    expect(picked.selected).toEqual({ id: older.id, title: "Older shop" });
  });

  it("returns a category context for archive samples", async () => {
    const category = await db.category.create({
      data: {
        title: "Sample archive category",
        slug: unique("cat"),
        createdAt: new Date("2025-07-01T00:00:00Z"),
      },
    });
    created.categories.push(category.id);

    const sample = await loadTemplateSample("POST_CATEGORY_ARCHIVE");

    expect(sample.category).toEqual({
      kind: "post",
      slug: category.slug,
      title: category.title,
    });
    expect(sample.gallery).toEqual([]);
  });

  it("returns the sample product's gallery in editorial order", async () => {
    const category = await createProductCategory("Gallery shop", new Date());
    const product = await createProduct({
      title: "Gallery sample product",
      firstPublishedAt: new Date("2025-06-01T00:00:00Z"),
      categoryId: category.id,
    });

    const createMedia = async (altText: string) => {
      const id = randomUUID();
      const media = await db.media.create({
        data: {
          id,
          name: `media-${unique("name")}`,
          altText,
          storedFile: {
            create: {
              key: `default/${id}/1/original`,
              driver: "local",
              contentType: "image/jpeg",
              size: 10,
            },
          },
        },
      });
      created.media.push(media.id);
      return media;
    };
    const first = await createMedia("Sample gallery first");
    const second = await createMedia("Sample gallery second");
    await db.productGallery.createMany({
      data: [
        { productId: product.versionId, mediaId: second.id, sort: 2 },
        { productId: product.versionId, mediaId: first.id, sort: 1 },
      ],
    });

    const sample = await loadTemplateSample("PRODUCT_DETAIL");

    expect(sample.category).toBeNull();
    expect(sample.gallery.map((entry) => entry.media.altText)).toEqual([
      "Sample gallery first",
      "Sample gallery second",
    ]);
    expect(sample.gallery.map((entry) => entry.sort)).toEqual([1, 2]);
  });

  it("normalizes the sample post body with the active ad blocks and keeps product bodies raw", async () => {
    const category = await db.category.create({
      data: {
        title: "Sample ad category",
        slug: unique("cat"),
        createdAt: new Date("2025-07-01T00:00:00Z"),
      },
    });
    created.categories.push(category.id);
    const tag = await db.tag.create({
      data: { title: "Sample ad tag", slug: unique("tag") },
    });
    created.tags.push(tag.id);
    const post = await createPost({
      title: "Sample ad post",
      firstPublishedAt: new Date("2025-07-01T00:00:00Z"),
      bodyText: "Sample ad body",
    });
    await db.postVersion.update({
      where: { id: post.versionId },
      data: {
        tiptapBodyData: {
          type: "doc",
          content: [
            {
              type: "paragraph",
              content: [{ type: "text", text: "Sample ad body" }],
            },
          ],
        },
        categories: { create: { categoryId: category.id, sort: 0 } },
        tags: { connect: { id: tag.id } },
      },
    });

    const campaign = await db.adCampaign.create({
      data: { name: `Sample ad campaign ${unique("ad")}`, isActive: true },
    });
    created.adCampaigns.push(campaign.id);

    const createBlock = async ({
      title,
      minWords = 0,
      excludedPostIds = [],
      excludedCategoryIds = [],
      excludedTagIds = [],
    }: {
      title: string;
      minWords?: number;
      excludedPostIds?: string[];
      excludedCategoryIds?: string[];
      excludedTagIds?: string[];
    }) => {
      await db.adBlock.create({
        data: {
          label: `${title} block`,
          layoutType: AdLayoutType.SINGLE,
          campaignId: campaign.id,
          isActive: true,
          placement: AdPositionPlacement.AFTER,
          reference: AdPositionReference.PARAGRAPH,
          referenceCount: 1,
          minWords,
          excludedPostIds,
          excludedCategoryIds,
          excludedTagIds,
          items: {
            create: {
              sourceType: AdItemSourceType.STATIC,
              title,
              description: `${title} description`,
              imageUrl: "/media/ad.jpg",
              url: "https://ads.example/",
              isActive: true,
            },
          },
        },
      });
    };

    await createBlock({ title: "Canvas Sample Ad" });
    await createBlock({ title: "Canvas Short Ad", minWords: 9999 });
    await createBlock({
      title: "Canvas Excluded Post Ad",
      excludedPostIds: [post.id],
    });
    await createBlock({
      title: "Canvas Excluded Category Ad",
      excludedCategoryIds: [category.id],
    });
    await createBlock({
      title: "Canvas Excluded Tag Ad",
      excludedTagIds: [tag.id],
    });

    const sample = await loadTemplateSample("POST_DETAIL", post.id);
    const serializedBody = JSON.stringify(sample.body);

    expect(serializedBody).toContain("Canvas Sample Ad");
    expect(serializedBody).toContain("adBlock");
    expect(serializedBody).not.toContain("Canvas Short Ad");
    expect(serializedBody).not.toContain("Canvas Excluded Post Ad");
    expect(serializedBody).not.toContain("Canvas Excluded Category Ad");
    expect(serializedBody).not.toContain("Canvas Excluded Tag Ad");

    const productCategory = await createProductCategory(
      "Sample ad shop",
      new Date("2025-07-01T00:00:00Z"),
    );
    const product = await createProduct({
      title: "Sample ad product",
      firstPublishedAt: new Date("2025-07-01T00:00:00Z"),
      categoryId: productCategory.id,
    });
    const productSample = await loadTemplateSample(
      "PRODUCT_DETAIL",
      product.id,
    );
    expect(JSON.stringify(productSample.body)).not.toContain("adBlock");
    expect(JSON.stringify(productSample.body)).not.toContain(
      "Canvas Sample Ad",
    );
  });

  it("carries the sample product's Action button context without integration secrets", async () => {
    const category = await createProductCategory(
      "Action sample shop",
      new Date("2025-07-01T00:00:00Z"),
    );
    const product = await createProduct({
      title: "Action sample ebook",
      firstPublishedAt: new Date("2025-07-01T00:00:00Z"),
      type: ProductType.EBOOK,
      categoryId: category.id,
    });

    const coverId = randomUUID();
    const cover = await db.media.create({
      data: {
        id: coverId,
        name: `media-${unique("name")}`,
        altText: "Action sample cover",
        storedFile: {
          create: {
            key: `default/${coverId}/1/original`,
            driver: "local",
            contentType: "image/jpeg",
            size: 10,
          },
        },
      },
    });
    created.media.push(cover.id);

    const form = await db.form.create({
      data: {
        name: `Action sample form ${unique("form")}`,
        content: {
          id: "root",
          isContainer: true,
          type: "Root",
          properties: {
            submission: {
              onSuccess: { type: "toast", successMessage: "Grazie!" },
            },
          },
          children: [
            {
              id: "form-marker-field",
              isContainer: false,
              type: "TextField",
              properties: {
                name: "marker",
                label: "Marker",
                helperText: "",
                placeholder: "",
                inputType: "text",
                validation: {},
              },
            },
          ],
        } as never,
        gtmEventName: "form_gtm",
      },
    });
    created.forms.push(form.id);

    await db.productVersion.update({
      where: { id: product.versionId },
      data: {
        acquisitionMode: ProductAcquisitionMode.FORM,
        formId: form.id,
        imageCoverId: cover.id,
      },
    });

    const sample = await loadTemplateSample("PRODUCT_DETAIL", product.id);
    const context = sample.product;

    expect(context).not.toBeNull();
    expect(context).toMatchObject({
      id: product.id,
      rootId: product.id,
      slug: product.slug,
      url: `/shop/${category.slug}/${product.slug}/`,
      type: "EBOOK",
      acquisitionMode: "FORM",
      title: "Action sample ebook",
      checkoutAvailable: false,
      form: { id: form.id, gtmEventName: "form_gtm" },
      cover: { altText: "Action sample cover" },
    });
    expect(context?.cover?.url).toContain("/media/");
    expect(JSON.stringify(context?.form?.content)).toContain(
      "form-marker-field",
    );
    expect(typeof context?.siteName === "string" || context?.siteName === null).toBe(
      true,
    );
    const serialized = JSON.stringify(context);
    expect(serialized).not.toContain("secretKey");
    expect(serialized).not.toContain("publishableKey");
    expect(serialized).not.toContain("pk_test");
  });
});
