import { randomUUID } from "node:crypto";

import type { ReactElement } from "react";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  session: { id: "template-editor-test-user" },
  siteLayout: {
    header: { data: { root: {}, content: [] }, state: "live" as const },
    footer: { data: { root: {}, content: [] }, state: "live" as const },
  },
  getSiteLayoutPreview: vi.fn(),
}));

vi.mock("@/shared/lib/auth-utils", () => ({
  requirePermission: vi.fn(async () => mocks.session),
}));

vi.mock("@/modules/site-regions/server/queries", () => ({
  getSiteLayoutPreview: mocks.getSiteLayoutPreview,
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
  WidgetSection,
  WidgetType,
} from "@/generated/prisma";
import {
  WidgetPostCategoryFilter,
  WidgetPostType,
} from "@/types";
import { db } from "@/shared/lib/db";

import TemplateEditorPage from "@/app/(admin)/admin/(routes)/page-templates/[rootId]/page";

const postRootIds: string[] = [];
const templateRootIds: string[] = [];
const categoryIds: string[] = [];
const productRootIds: string[] = [];
const productCategoryIds: string[] = [];
const mediaIds: string[] = [];
const widgetIds: string[] = [];
const tagIds: string[] = [];
const userIds: string[] = [];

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
  return { id: root.id, versionId: version.id, title };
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
  mocks.getSiteLayoutPreview.mockReset();
  mocks.getSiteLayoutPreview.mockResolvedValue(mocks.siteLayout);
  postRootIds.length = 0;
  templateRootIds.length = 0;
  categoryIds.length = 0;
  productRootIds.length = 0;
  productCategoryIds.length = 0;
  mediaIds.length = 0;
  widgetIds.length = 0;
  tagIds.length = 0;
  userIds.length = 0;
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
  if (tagIds.length > 0) {
    await db.tag.deleteMany({ where: { id: { in: tagIds } } });
  }
  if (productCategoryIds.length > 0) {
    await db.productCategory.deleteMany({
      where: { id: { in: productCategoryIds } },
    });
  }
  if (mediaIds.length > 0) {
    await db.media.deleteMany({ where: { id: { in: mediaIds } } });
  }
  if (widgetIds.length > 0) {
    await db.widget.deleteMany({ where: { id: { in: widgetIds } } });
  }
  if (userIds.length > 0) {
    await db.user.deleteMany({ where: { id: { in: userIds } } });
  }
});

describe("template editor page sample URL state", () => {
  it("reads the sample pick from the URL, builds the canvas sources metadata, passes the Site layout preview and never persists the pick", async () => {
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
      siteLayout: {
        header: { state: string };
        footer: { state: string };
      };
    };

    expect(props.siteLayout).toEqual(mocks.siteLayout);
    expect(mocks.getSiteLayoutPreview).toHaveBeenCalledWith({
      userId: mocks.session.id,
    });
    expect(props.metadata.template.sample).toEqual({
      id: older.id,
      title: older.title,
    });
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
      expect.arrayContaining([
        { id: older.id, title: older.title },
        { id: newer.id, title: newer.title },
      ]),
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

describe("template canvas sidebar widget snapshot", () => {
  async function createCurrentPostWidget() {
    const widget = await db.widget.create({
      data: {
        name: `sidebar-${unique("widget")}`,
        section: WidgetSection.POST_SIDEBAR,
        type: WidgetType.POST,
        sort: 1,
        isEnabled: true,
        metadata: {
          label: "Current category widget",
          type: WidgetType.POST,
          postType: WidgetPostType.ALL,
          posts: [],
          categoryFilter: WidgetPostCategoryFilter.CURRENT,
          categories: [],
          limit: 10,
        },
      },
    });
    widgetIds.push(widget.id);
  }

  it("uses the sample post categories for the sidebar widget snapshot", async () => {
    const viewedCategory = await db.category.create({
      data: { title: `Viewed ${unique("cat")}`, slug: unique("cat") },
    });
    const otherCategory = await db.category.create({
      data: { title: `Other ${unique("cat")}`, slug: unique("cat") },
    });
    categoryIds.push(viewedCategory.id, otherCategory.id);
    await createPost({
      title: "Older other category post",
      firstPublishedAt: new Date("2025-01-01T00:00:00Z"),
      categoryId: otherCategory.id,
    });
    await createPost({
      title: "Sample viewed post",
      firstPublishedAt: new Date("2025-06-01T00:00:00Z"),
      categoryId: viewedCategory.id,
    });
    await createPost({
      title: "Same category post",
      firstPublishedAt: new Date("2025-02-01T00:00:00Z"),
      categoryId: viewedCategory.id,
    });
    await createCurrentPostWidget();
    const template = await createTemplate(TemplatePageType.POST_DETAIL);

    const element = (await TemplateEditorPage({
      params: Promise.resolve({ rootId: template.rootId }),
      searchParams: Promise.resolve({}),
    })) as ReactElement<Record<string, unknown>>;
    const props = element.props as {
      metadata: {
        template: {
          postCategories: { category: { id: string } }[] | null;
        };
        collections: {
          sidebarWidgets: {
            items: {
              kind: string;
              label: string;
              posts: { title: string }[];
            }[];
          };
        };
      };
    };

    expect(props.metadata.template.postCategories).toEqual([
      { category: { id: viewedCategory.id } },
    ]);
    const widget = props.metadata.collections.sidebarWidgets.items[0];
    expect(widget?.kind).toBe("post");
    expect(widget?.label).toBe("Current category widget");
    expect(widget?.posts.map((post) => post.title)).toEqual([
      "Sample viewed post",
      "Same category post",
    ]);
  });

  it("carries the sample product Action button context in template canvas metadata", async () => {
    const category = await createProductCategory(
      "Action canvas shop",
      new Date("2025-06-01T00:00:00Z"),
    );
    const product = await createProduct({
      title: "Action canvas product",
      firstPublishedAt: new Date("2025-06-01T00:00:00Z"),
      categoryId: category.id,
    });
    const template = await createTemplate(TemplatePageType.PRODUCT_DETAIL);

    const element = (await TemplateEditorPage({
      params: Promise.resolve({ rootId: template.rootId }),
      searchParams: Promise.resolve({}),
    })) as ReactElement<Record<string, unknown>>;
    const props = element.props as {
      metadata: {
        template: {
          product: {
            id: string;
            rootId: string;
            slug: string;
            url: string;
            type: string;
            acquisitionMode: string;
            title: string;
            checkoutAvailable: boolean;
            form: unknown;
            cover: unknown;
            siteName: string | null;
          } | null;
        };
        dynamicValues: {
          sources: { key: string; preview: string }[];
        };
      };
    };

    const root = await db.productRoot.findUniqueOrThrow({
      where: { id: product.id },
      select: { slug: true },
    });

    expect(props.metadata.template.product).toMatchObject({
      id: product.id,
      rootId: product.id,
      slug: root.slug,
      url: `/shop/${category.slug}/${root.slug}/`,
      type: "WEBINAR",
      acquisitionMode: "PAID",
      title: "Action canvas product",
      checkoutAvailable: false,
      form: null,
      cover: null,
    });
    expect(
      typeof props.metadata.template.product?.siteName === "string" ||
        props.metadata.template.product?.siteName === null,
    ).toBe(true);
    const serialized = JSON.stringify(props.metadata.template.product);
    expect(serialized).not.toContain("secretKey");
    expect(serialized).not.toContain("publishableKey");
    expect(serialized).not.toContain("pk_");
  });

  it("renders the archive sample sidebar snapshot without a post-category context", async () => {
    const archiveCategory = await db.category.create({
      data: { title: "Archive sample", slug: unique("cat") },
    });
    const otherCategory = await db.category.create({
      data: { title: "Other sample", slug: unique("cat") },
    });
    categoryIds.push(archiveCategory.id, otherCategory.id);
    await createPost({
      title: "Archive sample post",
      firstPublishedAt: new Date("2025-01-01T00:00:00Z"),
      categoryId: archiveCategory.id,
    });
    await createPost({
      title: "Outside sample post",
      firstPublishedAt: new Date("2025-02-01T00:00:00Z"),
      categoryId: otherCategory.id,
    });
    await createCurrentPostWidget();
    const template = await createTemplate(TemplatePageType.POST_CATEGORY_ARCHIVE);

    const element = (await TemplateEditorPage({
      params: Promise.resolve({ rootId: template.rootId }),
      searchParams: Promise.resolve({}),
    })) as ReactElement<Record<string, unknown>>;
    const props = element.props as {
      metadata: {
        template: { postCategories: unknown };
        collections: {
          sidebarWidgets: {
            items: { posts: { title: string }[] }[];
          };
        };
      };
    };

    expect(props.metadata.template.postCategories).toBeNull();
    expect(
      props.metadata.collections.sidebarWidgets.items[0]?.posts.map(
        (post) => post.title,
      ),
    ).toEqual(
      expect.arrayContaining(["Archive sample post", "Outside sample post"]),
    );
  });
});

describe("template canvas post context", () => {
  type PostContextProps = {
    metadata: {
      template: {
        post: {
          tags: { title: string; slug: string }[];
          categories: { title: string; slug: string }[];
          authors: {
            firstName: string | null;
            lastName: string | null;
            bio: string | null;
            imageUrl: string | null;
          }[];
        } | null;
      };
    };
  };

  type AuthorSpec = {
    firstName: string;
    lastName: string;
    bio: string;
    imageUrl: string;
    sort: number;
  };

  async function createPostWithContext({
    title,
    firstPublishedAt,
    tagTitle,
    categoryTitle,
    authors = [],
  }: {
    title: string;
    firstPublishedAt: Date;
    tagTitle: string;
    categoryTitle: string;
    authors?: AuthorSpec[];
  }) {
    const tag = await db.tag.create({
      data: { title: tagTitle, slug: unique("tag") },
    });
    tagIds.push(tag.id);
    const category = await db.category.create({
      data: { title: categoryTitle, slug: unique("cat") },
    });
    categoryIds.push(category.id);
    const post = await createPost({ title, firstPublishedAt });
    const authorLinks: { userId: string; sort: number }[] = [];
    for (const spec of authors) {
      const user = await db.user.create({
        data: {
          firstName: spec.firstName,
          lastName: spec.lastName,
          bio: spec.bio,
          imageUrl: spec.imageUrl,
          email: `${unique("author")}@example.test`,
        },
      });
      userIds.push(user.id);
      authorLinks.push({ userId: user.id, sort: spec.sort });
    }
    await db.postVersion.update({
      where: { id: post.versionId },
      data: {
        tags: { connect: [{ id: tag.id }] },
        categories: {
          create: [{ categoryId: category.id, sort: 0 }],
        },
        ...(authorLinks.length > 0
          ? { authors: { create: authorLinks } }
          : {}),
      },
    });
    return { post, tag, category };
  }

  it("carries the sample post's tags, categories and authors and follows the sample picker", async () => {
    const newer = await createPostWithContext({
      title: "Newer terms sample",
      firstPublishedAt: new Date("2025-06-01T00:00:00Z"),
      tagTitle: "Newer canvas tag",
      categoryTitle: "Newer canvas category",
      authors: [
        {
          firstName: "Grace",
          lastName: "Newer",
          bio: "Newer second author",
          imageUrl: "/media/newer-grace.jpg",
          sort: 1,
        },
        {
          firstName: "Ada",
          lastName: "Newer",
          bio: "Newer first author",
          imageUrl: "/media/newer-ada.jpg",
          sort: 0,
        },
      ],
    });
    const older = await createPostWithContext({
      title: "Older terms sample",
      firstPublishedAt: new Date("2025-01-01T00:00:00Z"),
      tagTitle: "Older canvas tag",
      categoryTitle: "Older canvas category",
      authors: [
        {
          firstName: "Ada",
          lastName: "Older",
          bio: "Older author bio",
          imageUrl: "/media/older-ada.jpg",
          sort: 0,
        },
      ],
    });
    const template = await createTemplate(TemplatePageType.POST_DETAIL);

    const defaultElement = (await TemplateEditorPage({
      params: Promise.resolve({ rootId: template.rootId }),
      searchParams: Promise.resolve({}),
    })) as ReactElement<Record<string, unknown>>;
    const defaultProps = defaultElement.props as PostContextProps;

    expect(defaultProps.metadata.template.post).toEqual({
      tags: [{ title: newer.tag.title, slug: newer.tag.slug }],
      categories: [
        { title: newer.category.title, slug: newer.category.slug },
      ],
      authors: [
        {
          firstName: "Ada",
          lastName: "Newer",
          bio: "Newer first author",
          imageUrl: "/media/newer-ada.jpg",
        },
        {
          firstName: "Grace",
          lastName: "Newer",
          bio: "Newer second author",
          imageUrl: "/media/newer-grace.jpg",
        },
      ],
    });

    const pickedElement = (await TemplateEditorPage({
      params: Promise.resolve({ rootId: template.rootId }),
      searchParams: Promise.resolve({ sample: older.post.id }),
    })) as ReactElement<Record<string, unknown>>;
    const pickedProps = pickedElement.props as PostContextProps;

    expect(pickedProps.metadata.template.post).toEqual({
      tags: [{ title: older.tag.title, slug: older.tag.slug }],
      categories: [
        { title: older.category.title, slug: older.category.slug },
      ],
      authors: [
        {
          firstName: "Ada",
          lastName: "Older",
          bio: "Older author bio",
          imageUrl: "/media/older-ada.jpg",
        },
      ],
    });
  });

  it("carries no post context on non-post templates", async () => {
    for (const pageType of [
      TemplatePageType.POST_CATEGORY_ARCHIVE,
      TemplatePageType.PRODUCT_DETAIL,
    ] as const) {
      const template = await createTemplate(pageType);

      const element = (await TemplateEditorPage({
        params: Promise.resolve({ rootId: template.rootId }),
        searchParams: Promise.resolve({}),
      })) as ReactElement<Record<string, unknown>>;
      const props = element.props as PostContextProps;

      expect(props.metadata.template.post, pageType).toBeNull();
    }
  });
});
