import { randomUUID } from "node:crypto";

import type { ReactElement } from "react";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/shared/lib/auth-utils", () => ({
  requirePermission: vi.fn(async () => undefined),
}));

vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));

vi.mock("@/modules/templates/ui/views/template-editor-view", () => ({
  TemplateEditorView: () => null,
}));

import {
  ContentStatus,
  ProductAcquisitionMode,
  ProductType,
  TemplatePageType,
} from "@/generated/prisma";
import { db } from "@/shared/lib/db";

import TemplateEditorPage from "@/app/(admin)/admin/(routes)/page-templates/[rootId]/page";

const postRootIds: string[] = [];
const templateRootIds: string[] = [];
const categoryIds: string[] = [];
const productRootIds: string[] = [];
const productCategoryIds: string[] = [];
const mediaIds: string[] = [];

function unique(prefix: string) {
  return `${prefix}-${randomUUID().slice(0, 8)}`;
}

async function createPost({
  title,
  firstPublishedAt,
  categoryId,
}: {
  title: string;
  firstPublishedAt: Date;
  categoryId?: string;
}) {
  const root = await db.postRoot.create({
    data: { slug: unique("post"), firstPublishedAt },
  });
  postRootIds.push(root.id);
  const version = await db.postVersion.create({
    data: {
      rootId: root.id,
      version: 1,
      title,
      status: ContentStatus.PUBLISHED,
      publishedAt: firstPublishedAt,
      ...(categoryId
        ? { categories: { create: { categoryId, sort: 0 } } }
        : {}),
    },
  });
  await db.postRoot.update({
    where: { id: root.id },
    data: { currentVersionId: version.id, liveVersionId: version.id },
  });
  return { id: root.id, title };
}

async function createMedia(altText: string) {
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
  mediaIds.push(media.id);
  return media;
}

async function createProductCategory(title: string, createdAt: Date) {
  const category = await db.productCategory.create({
    data: { title, slug: unique("shop"), createdAt },
  });
  productCategoryIds.push(category.id);
  return category;
}

async function createProduct({
  title,
  firstPublishedAt,
  categoryId,
  gallery,
}: {
  title: string;
  firstPublishedAt: Date;
  categoryId: string;
  gallery?: { mediaId: string; sort: number }[];
}) {
  const root = await db.productRoot.create({
    data: {
      slug: unique("product"),
      type: ProductType.WEBINAR,
      firstPublishedAt,
    },
  });
  productRootIds.push(root.id);

  const version = await db.productVersion.create({
    data: {
      rootId: root.id,
      version: 1,
      title,
      status: ContentStatus.PUBLISHED,
      publishedAt: firstPublishedAt,
      categoryId,
      price: 49,
      acquisitionMode: ProductAcquisitionMode.PAID,
      metadata: {
        type: "WEBINAR",
        seats: 20,
        platform: "Zoom",
        isOpen: true,
        lessons: [],
      },
      ...(gallery
        ? {
            gallery: {
              create: gallery.map((entry) => ({
                mediaId: entry.mediaId,
                sort: entry.sort,
              })),
            },
          }
        : {}),
    },
  });

  await db.productRoot.update({
    where: { id: root.id },
    data: { currentVersionId: version.id, liveVersionId: version.id },
  });

  return { id: root.id, title };
}

async function createTemplate(
  pageType: TemplatePageType = TemplatePageType.POST_DETAIL,
) {
  const root = await db.templateRoot.create({
    data: {
      pageType,
      name: `Template ${unique("name")}`,
    },
  });
  templateRootIds.push(root.id);
  const puckData = {
    root: {},
    content: [{ type: "Text", props: { id: "title", text: "<p>{{ post.title }}</p>" } }],
  };
  const version = await db.templateVersion.create({
    data: {
      rootId: root.id,
      version: 1,
      status: ContentStatus.DRAFT,
      puckData: puckData as unknown as PrismaJson.PuckData,
    },
  });
  await db.templateRoot.update({
    where: { id: root.id },
    data: { currentVersionId: version.id },
  });
  return { rootId: root.id, versionId: version.id, puckData };
}

beforeEach(() => {
  postRootIds.length = 0;
  templateRootIds.length = 0;
  categoryIds.length = 0;
  productRootIds.length = 0;
  productCategoryIds.length = 0;
  mediaIds.length = 0;
});

afterEach(async () => {
  if (templateRootIds.length > 0) {
    await db.templateRoot.deleteMany({
      where: { id: { in: templateRootIds } },
    });
  }
  if (postRootIds.length > 0) {
    await db.postRoot.deleteMany({ where: { id: { in: postRootIds } } });
  }
  if (productRootIds.length > 0) {
    await db.productRoot.deleteMany({
      where: { id: { in: productRootIds } },
    });
  }
  if (categoryIds.length > 0) {
    await db.category.deleteMany({ where: { id: { in: categoryIds } } });
  }
  if (productCategoryIds.length > 0) {
    await db.productCategory.deleteMany({
      where: { id: { in: productCategoryIds } },
    });
  }
  if (mediaIds.length > 0) {
    await db.media.deleteMany({ where: { id: { in: mediaIds } } });
  }
});

describe("template editor page sample URL state", () => {
  it("reads the sample pick from the URL, builds the canvas sources metadata and never persists the pick", async () => {
    const older = await createPost({
      title: "Older sample",
      firstPublishedAt: new Date("2025-01-01T00:00:00Z"),
    });
    const newer = await createPost({
      title: "Newer sample",
      firstPublishedAt: new Date("2025-06-01T00:00:00Z"),
    });
    const template = await createTemplate();

    const element = (await TemplateEditorPage({
      params: Promise.resolve({ rootId: template.rootId }),
      searchParams: Promise.resolve({ sample: older.id }),
    })) as ReactElement<Record<string, unknown>>;

    const props = element.props as {
      metadata: {
        template: {
          sample: { id: string; title: string };
          sources: Record<string, { value: unknown }>;
        };
        dynamicValues: {
          sources: Array<{
            key: string;
            label: string;
            group: string;
            category: string;
            preview: string;
          }>;
        };
      };
      sampleOptions: { id: string; title: string }[];
      selectedSampleId: string;
    };

    expect(props.metadata.template.sample).toEqual(older);
    expect(props.metadata.template.sources["post.title"]?.value).toBe(
      "Older sample",
    );
    expect(
      props.metadata.dynamicValues.sources.find(
        (source) => source.key === "post.title",
      ),
    ).toEqual({
      key: "post.title",
      label: "Title",
      group: "Post",
      category: "text",
      preview: "Older sample",
    });
    expect(
      props.metadata.dynamicValues.sources.some(
        (source) => source.key === "settings.siteName",
      ),
    ).toBe(true);
    expect(props.selectedSampleId).toBe(older.id);
    expect(props.sampleOptions).toEqual(
      expect.arrayContaining([older, newer]),
    );

    const stored = await db.templateVersion.findUniqueOrThrow({
      where: { id: template.versionId },
      select: { puckData: true },
    });
    expect(stored.puckData).toEqual(template.puckData);
    expect(JSON.stringify(stored.puckData)).not.toContain(older.id);
  });

  it("uses the default (most recently published) sample when the URL carries none", async () => {
    const older = await createPost({
      title: "Older default check",
      firstPublishedAt: new Date("2025-01-01T00:00:00Z"),
    });
    const newer = await createPost({
      title: "Newer default check",
      firstPublishedAt: new Date("2025-06-01T00:00:00Z"),
    });
    const template = await createTemplate();

    const element = (await TemplateEditorPage({
      params: Promise.resolve({ rootId: template.rootId }),
      searchParams: Promise.resolve({}),
    })) as ReactElement<Record<string, unknown>>;

    const props = element.props as {
      metadata: {
        template: { sample: { id: string }; sources: Record<string, { value: unknown }> };
      };
      selectedSampleId: string;
    };

    expect(props.metadata.template.sample.id).toBe(newer.id);
    expect(props.metadata.template.sources["post.title"]?.value).toBe(
      "Newer default check",
    );
    expect(props.selectedSampleId).not.toBe(older.id);
  });
});

describe("template archive canvas listing preview", () => {
  it("supplies the sample archive category context and its collection previews", async () => {
    const olderCategory = await db.category.create({
      data: {
        title: "Older archive category",
        slug: unique("cat"),
        createdAt: new Date("2025-01-01T00:00:00Z"),
      },
    });
    const newerCategory = await db.category.create({
      data: {
        title: "Newer archive category",
        slug: unique("cat"),
        createdAt: new Date("2025-06-01T00:00:00Z"),
      },
    });
    categoryIds.push(olderCategory.id, newerCategory.id);
    await createPost({
      title: "Post in newer category",
      firstPublishedAt: new Date("2025-06-01T00:00:00Z"),
      categoryId: newerCategory.id,
    });
    await createPost({
      title: "Post in older category",
      firstPublishedAt: new Date("2025-06-02T00:00:00Z"),
      categoryId: olderCategory.id,
    });
    const template = await createTemplate(TemplatePageType.POST_CATEGORY_ARCHIVE);

    const element = (await TemplateEditorPage({
      params: Promise.resolve({ rootId: template.rootId }),
      searchParams: Promise.resolve({}),
    })) as ReactElement<Record<string, unknown>>;
    const props = element.props as {
      metadata: {
        template: {
          category: { kind: string; slug: string; title: string } | null;
          gallery: unknown[];
        };
        collections: {
          latestPosts: {
            items: { title: string }[];
            options: { categories: { title: string }[] };
          };
          products: { items: { title: string }[] };
        };
      };
    };

    expect(props.metadata.template.category).toEqual({
      kind: "post",
      slug: newerCategory.slug,
      title: newerCategory.title,
    });
    expect(props.metadata.template.gallery).toEqual([]);
    expect(
      props.metadata.collections.latestPosts.items.map((post) => post.title),
    ).toContain("Post in newer category");
    expect(
      props.metadata.collections.latestPosts.items.map((post) => post.title),
    ).not.toContain("Post in older category");
    expect(
      props.metadata.collections.latestPosts.options.categories.map(
        (category) => category.title,
      ),
    ).toEqual(expect.arrayContaining([olderCategory.title, newerCategory.title]));
    expect(props.metadata.collections.products?.items).toEqual([]);
  });

  it("previews the sample product gallery in the canvas metadata", async () => {
    const category = await createProductCategory(
      "Gallery shop",
      new Date("2025-06-01T00:00:00Z"),
    );
    const first = await createMedia("Canvas gallery first");
    const second = await createMedia("Canvas gallery second");
    await createProduct({
      title: "Canvas gallery product",
      firstPublishedAt: new Date("2025-06-01T00:00:00Z"),
      categoryId: category.id,
      gallery: [
        { mediaId: second.id, sort: 2 },
        { mediaId: first.id, sort: 1 },
      ],
    });
    const template = await createTemplate(TemplatePageType.PRODUCT_DETAIL);

    const element = (await TemplateEditorPage({
      params: Promise.resolve({ rootId: template.rootId }),
      searchParams: Promise.resolve({}),
    })) as ReactElement<Record<string, unknown>>;
    const props = element.props as {
      metadata: {
        template: {
          category: unknown;
          gallery: { sort: number; media: { altText: string | null } }[];
        };
        collections: {
          products: { items: { title: string }[] };
        };
      };
    };

    expect(props.metadata.template.category).toBeNull();
    expect(
      props.metadata.template.gallery.map((entry) => entry.media.altText),
    ).toEqual(["Canvas gallery first", "Canvas gallery second"]);
    expect(
      props.metadata.collections.products.items.map((item) => item.title),
    ).toContain("Canvas gallery product");
  });

  it("supplies the product archive category context and its filtered products", async () => {
    const olderCategory = await createProductCategory(
      "Older shop archive",
      new Date("2025-01-01T00:00:00Z"),
    );
    const newerCategory = await createProductCategory(
      "Newer shop archive",
      new Date("2025-06-01T00:00:00Z"),
    );
    await createProduct({
      title: "Product in newer category",
      firstPublishedAt: new Date("2025-06-01T00:00:00Z"),
      categoryId: newerCategory.id,
    });
    await createProduct({
      title: "Product in older category",
      firstPublishedAt: new Date("2025-06-02T00:00:00Z"),
      categoryId: olderCategory.id,
    });
    const template = await createTemplate(
      TemplatePageType.PRODUCT_CATEGORY_ARCHIVE,
    );

    const element = (await TemplateEditorPage({
      params: Promise.resolve({ rootId: template.rootId }),
      searchParams: Promise.resolve({}),
    })) as ReactElement<Record<string, unknown>>;
    const props = element.props as {
      metadata: {
        template: {
          category: { kind: string; slug: string; title: string } | null;
        };
        collections: {
          latestPosts: { items: { title: string }[] };
          products: { items: { title: string }[] };
        };
      };
    };

    expect(props.metadata.template.category).toEqual({
      kind: "product",
      slug: newerCategory.slug,
      title: newerCategory.title,
    });
    expect(props.metadata.collections.latestPosts.items).toEqual([]);
    expect(
      props.metadata.collections.products.items.map((item) => item.title),
    ).toContain("Product in newer category");
    expect(
      props.metadata.collections.products.items.map((item) => item.title),
    ).not.toContain("Product in older category");
  });
});
