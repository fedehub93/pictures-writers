import { randomUUID } from "node:crypto";

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { renderToReadableStream } from "react-dom/server";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/",
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));

import {
  AdItemSourceType,
  AdLayoutType,
  AdPositionPlacement,
  AdPositionReference,
  ContentStatus,
  ProductAcquisitionMode,
  ProductType,
  TemplateAssignmentScope,
  TemplatePageType,
  WidgetSection,
  WidgetType,
} from "@/generated/prisma";
import {
  WidgetCategoryType,
  WidgetPostCategoryFilter,
  WidgetPostType,
  WidgetProductType,
} from "@/types";
import { formatDate, formatPrice } from "@/shared/lib/format";
import { db } from "@/shared/lib/db";
import { EbookType } from "@/modules/shop/products/types";

import Page, {
  generateMetadata as generatePostMetadata,
} from "@/app/(home)/(routes)/[...slug]/page";
import BlogPage, {
  generateMetadata as generateBlogMetadata,
} from "@/app/(home)/(routes)/blog/[slug]/page";
import ShopCategoryPage, {
  generateMetadata as generateShopCategoryMetadata,
} from "@/app/(home)/(routes)/shop/[categorySlug]/page";
import ProductPage, {
  generateMetadata as generateProductMetadata,
} from "@/app/(home)/(routes)/shop/[categorySlug]/[productSlug]/page";

const created = {
  templateRoots: [] as string[],
  postRoots: [] as string[],
  productRoots: [] as string[],
  pageRoots: [] as string[],
  categories: [] as string[],
  productCategories: [] as string[],
  seos: [] as string[],
  users: [] as string[],
  tags: [] as string[],
  media: [] as string[],
  adCampaigns: [] as string[],
  widgets: [] as string[],
};

let settingsId = "";
let originalSettings = {
  siteName: null as string | null,
  siteUrl: null as string | null,
  logoUrl: null as string | null,
  contactEmail: null as string | null,
  organizationName: null as string | null,
  organizationFounder: null as string | null,
  organizationFoundingDate: null as string | null,
  organizationAddress: null as string | null,
};
let originalSocialUrl: string | null = null;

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
  created.media.push(media.id);
  return media;
}

function unique(prefix: string) {
  return `${prefix}-${randomUUID().slice(0, 8)}`;
}

function textBlock(id: string, text: string) {
  return { type: "Text", props: { id, text } };
}

function templateDocument(marker: string) {
  return {
    root: {},
    content: [
      textBlock("before", `<p>Template ${marker}</p>`),
      { type: "PostBody", props: { id: "body" } },
      textBlock("after", "<p>Template end</p>"),
    ],
  };
}

async function createTemplate({
  pageType,
  document,
  live = true,
}: {
  pageType: TemplatePageType;
  document: PrismaJson.PuckData;
  live?: boolean;
}) {
  const root = await db.templateRoot.create({
    data: { pageType, name: `Template ${unique("name")}` },
  });
  created.templateRoots.push(root.id);

  const version = await db.templateVersion.create({
    data: {
      rootId: root.id,
      version: 1,
      status: live ? ContentStatus.PUBLISHED : ContentStatus.DRAFT,
      puckData: document,
      publishedAt: live ? new Date() : null,
    },
  });

  await db.templateRoot.update({
    where: { id: root.id },
    data: {
      currentVersionId: version.id,
      ...(live ? { liveVersionId: version.id } : {}),
    },
  });

  return root;
}

async function assignDefault(pageType: TemplatePageType, templateRootId: string) {
  await db.templateAssignment.create({
    data: {
      pageType,
      scope: TemplateAssignmentScope.TYPE_DEFAULT,
      templateRootId,
    },
  });
}

async function createSeo(title: string) {
  const seo = await db.seo.create({
    data: { title, description: `${title} description`, version: 1 },
  });
  created.seos.push(seo.id);
  return seo;
}

async function createPost({
  title,
  bodyText,
  seoTitle = title,
  categoryId,
}: {
  title: string;
  bodyText: string;
  seoTitle?: string;
  categoryId?: string;
}) {
  const slug = unique("post");
  const category = categoryId
    ? { id: categoryId }
    : await db.category.create({
        data: { title: `Category ${unique("cat")}`, slug: unique("cat") },
      });
  if (!categoryId) created.categories.push(category.id);
  const seo = await createSeo(seoTitle);
  const root = await db.postRoot.create({
    data: {
      slug,
      firstPublishedAt: new Date("2025-01-01T00:00:00Z"),
    },
  });
  created.postRoots.push(root.id);

  const version = await db.postVersion.create({
    data: {
      rootId: root.id,
      title,
      description: `${title} description`,
      version: 1,
      status: ContentStatus.PUBLISHED,
      publishedAt: new Date("2025-01-01T00:00:00Z"),
      tiptapBodyData: {
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [{ type: "text", text: bodyText }],
          },
        ],
      },
      seoId: seo.id,
      categories: {
        create: { categoryId: category.id, sort: 0 },
      },
    },
  });

  await db.postRoot.update({
    where: { id: root.id },
    data: {
      currentVersionId: version.id,
      liveVersionId: version.id,
    },
  });

  return {
    rootId: root.id,
    versionId: version.id,
    slug,
    title,
    categoryId: category.id,
  };
}

async function createProduct({
  title,
  descriptionText,
  withSeo = false,
}: {
  title: string;
  descriptionText: string;
  withSeo?: boolean;
}) {
  const slug = unique("product");
  const category = await db.productCategory.create({
    data: { title: `Shop ${unique("shop")}`, slug: unique("shop") },
  });
  created.productCategories.push(category.id);
  const root = await db.productRoot.create({
    data: { slug, type: ProductType.WEBINAR },
  });
  created.productRoots.push(root.id);

  let seoId: string | undefined;
  let userId: string | undefined;
  if (withSeo) {
    const seo = await createSeo(`Product SEO ${title}`);
    seoId = seo.id;
    const user = await db.user.create({
      data: {
        firstName: "Product",
        lastName: "Author",
        email: `${slug}@example.test`,
      },
    });
    created.users.push(user.id);
    userId = user.id;
  }

  const version = await db.productVersion.create({
    data: {
      rootId: root.id,
      title,
      version: 1,
      status: ContentStatus.PUBLISHED,
      categoryId: category.id,
      publishedAt: new Date("2025-01-01T00:00:00Z"),
      price: 49,
      acquisitionMode: ProductAcquisitionMode.PAID,
      metadata: {
        type: "WEBINAR",
        seats: 20,
        platform: "Zoom",
        isOpen: true,
        lessons: [],
      },
      tiptapDescription: {
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [{ type: "text", text: descriptionText }],
          },
        ],
      },
      ...(seoId ? { seoId } : {}),
      ...(userId ? { userId } : {}),
    },
  });

  await db.productRoot.update({
    where: { id: root.id },
    data: {
      currentVersionId: version.id,
      liveVersionId: version.id,
    },
  });

  return {
    rootId: root.id,
    versionId: version.id,
    slug,
    title,
    categoryId: category.id,
    categorySlug: category.slug,
  };
}

async function createSidebarWidget({
  name,
  sort,
  type,
  metadata,
  isEnabled = true,
}: {
  name: string;
  sort: number;
  type: WidgetType;
  metadata: PrismaJson.WidgetMetadata;
  isEnabled?: boolean;
}) {
  const widget = await db.widget.create({
    data: {
      name,
      section: WidgetSection.POST_SIDEBAR,
      type,
      sort,
      isEnabled,
      metadata,
    },
  });
  created.widgets.push(widget.id);
  return widget;
}

async function createPublishedPage({
  slug,
  puckData,
}: {
  slug: string;
  puckData: PrismaJson.PuckData;
}) {
  const root = await db.pageRoot.create({
    data: {
      slug,
      firstPublishedAt: new Date("2025-01-01T00:00:00Z"),
    },
  });
  created.pageRoots.push(root.id);

  const version = await db.pageVersion.create({
    data: {
      rootId: root.id,
      title: `Page ${slug}`,
      version: 1,
      status: ContentStatus.PUBLISHED,
      publishedAt: new Date("2025-01-01T00:00:00Z"),
      puckData,
    },
  });

  await db.pageRoot.update({
    where: { id: root.id },
    data: { currentVersionId: version.id, liveVersionId: version.id },
  });
}

async function renderNode(node: React.ReactNode) {
  const stream = await renderToReadableStream(node);

  return new Response(stream).text();
}

function extractJsonLd(html: string): Record<string, unknown>[] {
  return [
    ...html.matchAll(
      /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g,
    ),
  ].map((match) => JSON.parse(match[1] ?? "null") as Record<string, unknown>);
}

function stripJsonLd(html: string): string {
  return html.replace(
    /<script type="application\/ld\+json">[\s\S]*<\/script>/g,
    "",
  );
}

async function expectRedirect(
  node: React.ReactNode | Promise<React.ReactNode>,
  target: string,
) {
  await expect(
    (async () => renderNode(await node))(),
  ).rejects.toThrow(`NEXT_REDIRECT:${target}`);
}

async function createAdBlock({
  title,
  reference = AdPositionReference.PARAGRAPH,
  referenceCount = 1,
  placement = AdPositionPlacement.AFTER,
  minWords = 0,
  excludedPostIds = [],
  excludedCategoryIds = [],
  excludedTagIds = [],
}: {
  title: string;
  reference?: AdPositionReference;
  referenceCount?: number;
  placement?: AdPositionPlacement;
  minWords?: number;
  excludedPostIds?: string[];
  excludedCategoryIds?: string[];
  excludedTagIds?: string[];
}) {
  const campaign = await db.adCampaign.create({
    data: { name: `Ad campaign ${unique("ad")}`, isActive: true },
  });
  created.adCampaigns.push(campaign.id);

  await db.adBlock.create({
    data: {
      label: `${title} block`,
      layoutType: AdLayoutType.SINGLE,
      campaignId: campaign.id,
      isActive: true,
      placement,
      reference,
      referenceCount,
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
}

function postProps(slug: string): PageProps<"/[...slug]"> {
  return {
    params: Promise.resolve({ slug: [slug] }),
    searchParams: Promise.resolve({}),
  };
}

function productProps(
  categorySlug: string,
  productSlug: string,
): PageProps<"/shop/[categorySlug]/[productSlug]"> {
  return {
    params: Promise.resolve({ categorySlug, productSlug }),
    searchParams: Promise.resolve({}),
  };
}

function shopCategoryProps(
  categorySlug: string,
): PageProps<"/shop/[categorySlug]"> {
  return {
    params: Promise.resolve({ categorySlug }),
    searchParams: Promise.resolve({}),
  };
}

beforeAll(async () => {
  const settings = await db.settings.findFirstOrThrow({
    select: {
      id: true,
      siteName: true,
      siteUrl: true,
      logoUrl: true,
      contactEmail: true,
      organizationName: true,
      organizationFounder: true,
      organizationFoundingDate: true,
      organizationAddress: true,
    },
  });
  settingsId = settings.id;
  originalSettings = {
    siteName: settings.siteName,
    siteUrl: settings.siteUrl,
    logoUrl: settings.logoUrl,
    contactEmail: settings.contactEmail,
    organizationName: settings.organizationName,
    organizationFounder: settings.organizationFounder,
    organizationFoundingDate: settings.organizationFoundingDate,
    organizationAddress: settings.organizationAddress,
  };
  const social = await db.socialChannel.findFirst({
    where: { entityId: settingsId, entityType: "SITE", key: "YOUTUBE" },
    select: { url: true },
  });
  originalSocialUrl = social?.url ?? null;
});

beforeEach(async () => {
  created.templateRoots.length = 0;
  created.postRoots.length = 0;
  created.productRoots.length = 0;
  created.pageRoots.length = 0;
  created.categories.length = 0;
  created.productCategories.length = 0;
  created.seos.length = 0;
  created.users.length = 0;
  created.tags.length = 0;
  created.media.length = 0;
  created.adCampaigns.length = 0;
  created.widgets.length = 0;

  await db.settings.update({
    where: { id: settingsId },
    data: originalSettings,
  });
  await db.socialChannel.updateMany({
    where: { entityId: settingsId, entityType: "SITE", key: "YOUTUBE" },
    data: { url: originalSocialUrl },
  });
});

afterEach(async () => {
  await db.settings.update({
    where: { id: settingsId },
    data: originalSettings,
  });
  await db.socialChannel.updateMany({
    where: { entityId: settingsId, entityType: "SITE", key: "YOUTUBE" },
    data: { url: originalSocialUrl },
  });

  if (created.templateRoots.length > 0) {
    await db.templateRoot.deleteMany({
      where: { id: { in: created.templateRoots } },
    });
  }
  if (created.postRoots.length > 0) {
    await db.postRoot.deleteMany({ where: { id: { in: created.postRoots } } });
  }
  if (created.productRoots.length > 0) {
    await db.productRoot.deleteMany({
      where: { id: { in: created.productRoots } },
    });
  }
  if (created.pageRoots.length > 0) {
    await db.pageRoot.deleteMany({ where: { id: { in: created.pageRoots } } });
  }
  if (created.tags.length > 0) {
    await db.tag.deleteMany({ where: { id: { in: created.tags } } });
  }
  if (created.media.length > 0) {
    await db.media.deleteMany({ where: { id: { in: created.media } } });
  }
  if (created.adCampaigns.length > 0) {
    await db.adCampaign.deleteMany({
      where: { id: { in: created.adCampaigns } },
    });
  }
  if (created.widgets.length > 0) {
    await db.widget.deleteMany({ where: { id: { in: created.widgets } } });
  }
  if (created.categories.length > 0) {
    await db.category.deleteMany({ where: { id: { in: created.categories } } });
  }
  if (created.productCategories.length > 0) {
    await db.productCategory.deleteMany({
      where: { id: { in: created.productCategories } },
    });
  }
  if (created.seos.length > 0) {
    await db.seo.deleteMany({ where: { id: { in: created.seos } } });
  }
  if (created.users.length > 0) {
    await db.user.deleteMany({ where: { id: { in: created.users } } });
  }
});

afterAll(async () => {
  await db.settings.update({
    where: { id: settingsId },
    data: originalSettings,
  });
  await db.socialChannel.updateMany({
    where: { entityId: settingsId, entityType: "SITE", key: "YOUTUBE" },
    data: { url: originalSocialUrl },
  });
});

describe("route-level template dispatch", () => {
  it("keeps the hard-coded post view when no template is assigned", async () => {
    const post = await createPost({
      title: "Hard-coded post title",
      bodyText: "Hard-coded post body",
    });

    const html = await renderNode(await Page(postProps(post.slug)));

    expect(html).toContain("Hard-coded post title");
    expect(html).toContain("Hard-coded post body");
    expect(html).toContain("blog-post__title");
  });

  it("falls through to the hard-coded post view when the assigned template has no live version", async () => {
    const post = await createPost({
      title: "Draft template fallback post",
      bodyText: "Fallback body",
    });
    const withoutTemplate = await renderNode(await Page(postProps(post.slug)));

    const template = await createTemplate({
      pageType: TemplatePageType.POST_DETAIL,
      document: templateDocument("draft-template-marker") as unknown as PrismaJson.PuckData,
      live: false,
    });
    await assignDefault(TemplatePageType.POST_DETAIL, template.id);

    const html = await renderNode(await Page(postProps(post.slug)));

    expect(html).toBe(withoutTemplate);
    expect(html).toContain("Draft template fallback post");
    expect(html).not.toContain("draft-template-marker");
  });

  it("renders an assigned post template with entity sources and the Content block, in authored order", async () => {
    const post = await createPost({
      title: "Templated post title",
      bodyText: "Templated post body marker",
    });
    const template = await createTemplate({
      pageType: TemplatePageType.POST_DETAIL,
      document: {
        root: {},
        content: [
          textBlock("title", "<p>{{ post.title }}</p>"),
          { type: "PostBody", props: { id: "body" } },
          textBlock("after", "<p>After the body</p>"),
        ],
      } as unknown as PrismaJson.PuckData,
    });
    await assignDefault(TemplatePageType.POST_DETAIL, template.id);

    const html = await renderNode(await Page(postProps(post.slug)));

    expect(html).toContain("Templated post title");
    expect(html).toContain("Templated post body marker");
    expect(html).toContain("After the body");
    expect(html.indexOf("Templated post title")).toBeLessThan(
      html.indexOf("Templated post body marker"),
    );
    expect(html.indexOf("Templated post body marker")).toBeLessThan(
      html.indexOf("After the body"),
    );
    expect(html).not.toContain("blog-post__title");
  });

  it("renders an assigned product template with the product description in the Content block", async () => {
    const product = await createProduct({
      title: "Templated product title",
      descriptionText: "Templated product description marker",
    });
    const template = await createTemplate({
      pageType: TemplatePageType.PRODUCT_DETAIL,
      document: {
        root: {},
        content: [
          textBlock("title", "<p>{{ product.title }}</p>"),
          { type: "PostBody", props: { id: "body" } },
        ],
      } as unknown as PrismaJson.PuckData,
    });
    await assignDefault(TemplatePageType.PRODUCT_DETAIL, template.id);

    const html = await renderNode(
      await ProductPage(productProps(product.categorySlug, product.slug)),
    );

    expect(html).toContain("Templated product title");
    expect(html).toContain("Templated product description marker");
    expect(html.indexOf("Templated product title")).toBeLessThan(
      html.indexOf("Templated product description marker"),
    );
  });

  it("keeps the hard-coded product view when no template is assigned", async () => {
    const product = await createProduct({
      title: "Hard-coded product title",
      descriptionText: "Hard-coded product description",
    });

    const html = await renderNode(
      await ProductPage(productProps(product.categorySlug, product.slug)),
    );

    expect(html).toContain("Hard-coded product title");
    expect(html).toContain("Hard-coded product description");
  });

  it("renders the full product gallery block in editorial order", async () => {
    const product = await createProduct({
      title: "Gallery product",
      descriptionText: "Gallery description",
    });
    const galleryFirst = await createMedia("Ordered gallery first");
    const gallerySecond = await createMedia("Ordered gallery second");
    await db.productVersion.update({
      where: { id: product.versionId },
      data: {
        gallery: {
          create: [
            { mediaId: gallerySecond.id, sort: 2 },
            { mediaId: galleryFirst.id, sort: 1 },
          ],
        },
      },
    });
    const template = await createTemplate({
      pageType: TemplatePageType.PRODUCT_DETAIL,
      document: {
        root: {},
        content: [
          textBlock("title", "<p>{{ product.title }}</p>"),
          { type: "ProductGallery", props: { id: "gallery" } },
        ],
      } as unknown as PrismaJson.PuckData,
    });
    await assignDefault(TemplatePageType.PRODUCT_DETAIL, template.id);

    const html = await renderNode(
      await ProductPage(productProps(product.categorySlug, product.slug)),
    );

    expect(html).toContain("Gallery product");
    expect(html).toContain('alt="Ordered gallery first"');
    expect(html).toContain('alt="Ordered gallery second"');
    expect(html.indexOf('alt="Ordered gallery first"')).toBeLessThan(
      html.indexOf('alt="Ordered gallery second"'),
    );
    expect(html).not.toContain("Product gallery");
  });

  it("renders the gallery block's empty state gracefully when the product has no gallery", async () => {
    const product = await createProduct({
      title: "No gallery product",
      descriptionText: "No gallery description",
    });
    const template = await createTemplate({
      pageType: TemplatePageType.PRODUCT_DETAIL,
      document: {
        root: {},
        content: [
          textBlock("title", "<p>{{ product.title }}</p>"),
          { type: "ProductGallery", props: { id: "gallery" } },
        ],
      } as unknown as PrismaJson.PuckData,
    });
    await assignDefault(TemplatePageType.PRODUCT_DETAIL, template.id);

    const html = await renderNode(
      await ProductPage(productProps(product.categorySlug, product.slug)),
    );

    expect(html).toContain("No gallery product");
    expect(html).not.toContain("Product gallery");
  });

  it("lists the post category's posts through LatestPosts instead of the authored filter", async () => {
    const category = await db.category.create({
      data: { title: `Listing ${unique("cat")}`, slug: unique("cat") },
    });
    const otherCategory = await db.category.create({
      data: { title: `Other ${unique("cat")}`, slug: unique("cat") },
    });
    created.categories.push(category.id, otherCategory.id);
    const listed = await createPost({
      title: "Post in archive category",
      bodyText: "Body",
      categoryId: category.id,
    });
    const excluded = await createPost({
      title: "Post in authored category",
      bodyText: "Body",
      categoryId: otherCategory.id,
    });
    const template = await createTemplate({
      pageType: TemplatePageType.POST_CATEGORY_ARCHIVE,
      document: {
        root: {},
        content: [
          textBlock("title", "<p>{{ category.title }}</p>"),
          {
            type: "LatestPosts",
            props: {
              id: "listing",
              content: { limit: 12, categorySlug: otherCategory.slug },
            },
          },
        ],
      } as unknown as PrismaJson.PuckData,
    });
    await assignDefault(TemplatePageType.POST_CATEGORY_ARCHIVE, template.id);

    const html = await renderNode(
      await BlogPage({
        params: Promise.resolve({ slug: category.slug }),
        searchParams: Promise.resolve({}),
      }),
    );

    expect(html).toContain(category.title);
    expect(html).toContain(listed.title);
    expect(html).not.toContain(excluded.title);
  });

  it("lists the product category's products through Products instead of the authored filter", async () => {
    const listed = await createProduct({
      title: "Product in archive category",
      descriptionText: "Body",
    });
    const excluded = await createProduct({
      title: "Product in authored category",
      descriptionText: "Body",
    });
    const template = await createTemplate({
      pageType: TemplatePageType.PRODUCT_CATEGORY_ARCHIVE,
      document: {
        root: {},
        content: [
          textBlock("title", "<p>{{ category.title }}</p>"),
          {
            type: "Products",
            props: {
              id: "listing",
              content: { limit: 12, categorySlug: excluded.categorySlug },
            },
          },
        ],
      } as unknown as PrismaJson.PuckData,
    });
    await assignDefault(
      TemplatePageType.PRODUCT_CATEGORY_ARCHIVE,
      template.id,
    );

    const html = await renderNode(
      await ShopCategoryPage(shopCategoryProps(listed.categorySlug)),
    );

    expect(html).toContain(listed.title);
    expect(html).not.toContain(excluded.title);
  });

  it("renders cross-kind collection blocks empty on archive templates", async () => {
    const category = await db.category.create({
      data: { title: `Cross ${unique("cat")}`, slug: unique("cat") },
    });
    created.categories.push(category.id);
    const post = await createPost({
      title: "Cross-kind post",
      bodyText: "Body",
      categoryId: category.id,
    });
    const product = await createProduct({
      title: "Cross-kind product",
      descriptionText: "Body",
    });

    const postArchiveTemplate = await createTemplate({
      pageType: TemplatePageType.POST_CATEGORY_ARCHIVE,
      document: {
        root: {},
        content: [
          textBlock("title", "<p>{{ category.title }}</p>"),
          {
            type: "Products",
            props: { id: "products", content: { limit: 12 } },
          },
        ],
      } as unknown as PrismaJson.PuckData,
    });
    await assignDefault(
      TemplatePageType.POST_CATEGORY_ARCHIVE,
      postArchiveTemplate.id,
    );
    const postArchiveHtml = await renderNode(
      await BlogPage({
        params: Promise.resolve({ slug: category.slug }),
        searchParams: Promise.resolve({}),
      }),
    );
    const postArchiveBody = stripJsonLd(postArchiveHtml);
    expect(postArchiveBody).not.toContain(product.title);
    expect(postArchiveBody).not.toContain(post.title);

    const productArchiveTemplate = await createTemplate({
      pageType: TemplatePageType.PRODUCT_CATEGORY_ARCHIVE,
      document: {
        root: {},
        content: [
          textBlock("title", "<p>{{ category.title }}</p>"),
          {
            type: "LatestPosts",
            props: { id: "posts", content: { limit: 12 } },
          },
        ],
      } as unknown as PrismaJson.PuckData,
    });
    await assignDefault(
      TemplatePageType.PRODUCT_CATEGORY_ARCHIVE,
      productArchiveTemplate.id,
    );
    const productArchiveHtml = await renderNode(
      await ShopCategoryPage(shopCategoryProps(product.categorySlug)),
    );
    const productArchiveBody = stripJsonLd(productArchiveHtml);
    expect(productArchiveBody).not.toContain(post.title);
    expect(productArchiveBody).not.toContain(product.title);
  });

  it("dispatches the shop category archive template", async () => {
    const product = await createProduct({
      title: "Category listing product",
      descriptionText: "Category listing description",
    });
    const template = await createTemplate({
      pageType: TemplatePageType.PRODUCT_CATEGORY_ARCHIVE,
      document: {
        root: {},
        content: [textBlock("title", "<p>{{ category.title }}</p>")],
      } as unknown as PrismaJson.PuckData,
    });
    await assignDefault(TemplatePageType.PRODUCT_CATEGORY_ARCHIVE, template.id);

    const html = await renderNode(
      await ShopCategoryPage(shopCategoryProps(product.categorySlug)),
    );

    const category = await db.productCategory.findUniqueOrThrow({
      where: { slug: product.categorySlug },
      select: { title: true },
    });
    expect(html).toContain(category.title);
    expect(html).not.toContain("I Nostri");
  });

  it("keeps the hard-coded shop category view when no template is assigned", async () => {
    const product = await createProduct({
      title: "Fallback category product",
      descriptionText: "Fallback category description",
    });

    const html = await renderNode(
      await ShopCategoryPage(shopCategoryProps(product.categorySlug)),
    );

    expect(html).toContain("I Nostri");
    expect(html).toContain("Fallback category product");
  });

  it("dispatches the blog category archive template", async () => {
    const category = await db.category.create({
      data: { title: `Blog ${unique("cat")}`, slug: unique("cat") },
    });
    created.categories.push(category.id);
    await createPost({
      title: "Blog archive post",
      bodyText: "Body",
      categoryId: category.id,
    });
    const template = await createTemplate({
      pageType: TemplatePageType.POST_CATEGORY_ARCHIVE,
      document: {
        root: {},
        content: [
          textBlock("title", "<p>{{ category.title }}</p>"),
          textBlock("description", "<p>{{ category.description }}</p>"),
        ],
      } as unknown as PrismaJson.PuckData,
    });
    await assignDefault(TemplatePageType.POST_CATEGORY_ARCHIVE, template.id);

    const html = await renderNode(
      await BlogPage({
        params: Promise.resolve({ slug: category.slug }),
        searchParams: Promise.resolve({}),
      }),
    );

    expect(html).toContain(category.title);
  });
});

describe("settings tokens on normal Puck pages", () => {
  it("resolves a settings token inside a normal published Page", async () => {
    const siteName = `Site ${unique("name")}`;
    await db.settings.update({
      where: { id: settingsId },
      data: { siteName },
    });
    const slug = unique("page");
    await createPublishedPage({
      slug,
      puckData: {
        root: {},
        content: [textBlock("welcome", "<p>Welcome {{ settings.siteName }}</p>")],
      } as unknown as PrismaJson.PuckData,
    });

    const html = await renderNode(await Page(postProps(slug)));

    expect(html).toContain(`Welcome ${siteName}`);
    expect(html).not.toContain("{{ settings.siteName }}");
  });
});

describe("source inventory on rendered templates", () => {
  it("renders every post detail and settings source, including dynamic image and link fields", async () => {
    const post = await createPost({
      title: "Inventory post title",
      bodyText: "Inventory body",
    });
    const version = await db.postVersion.findFirstOrThrow({
      where: { rootId: post.rootId },
    });
    const tag = await db.tag.create({
      data: { title: "Inventory tag", slug: unique("tag") },
    });
    created.tags.push(tag.id);
    const author = await db.user.create({
      data: {
        firstName: "Ada",
        lastName: "Lovelace",
        email: `${unique("author")}@example.test`,
      },
    });
    created.users.push(author.id);
    const cover = await createMedia("Post cover");
    await db.postVersion.update({
      where: { id: version.id },
      data: {
        imageCoverId: cover.id,
        tags: { connect: { id: tag.id } },
        authors: { create: { userId: author.id, sort: 0 } },
      },
    });
    const category = await db.postCategory.findFirstOrThrow({
      where: { postId: version.id },
      include: { category: { select: { title: true } } },
    });

    await db.settings.update({
      where: { id: settingsId },
      data: {
        siteName: "Inventory site",
        siteUrl: "https://inventory.example",
        logoUrl: "https://cdn.example/logo.png",
        contactEmail: "hello@inventory.example",
        organizationName: "Inventory org",
        organizationFounder: "Founder Name",
        organizationFoundingDate: "1999",
        organizationAddress: "Via Inventario 1",
      },
    });
    await db.socialChannel.updateMany({
      where: { entityId: settingsId, entityType: "SITE", key: "YOUTUBE" },
      data: { url: "https://youtube.com/@inventory" },
    });

    const template = await createTemplate({
      pageType: TemplatePageType.POST_DETAIL,
      document: {
        root: {},
        content: [
          textBlock(
            "post-sources",
            "<p>{{ post.title }}|{{ post.description }}|{{ post.publishedAt }}|{{ post.authorNames }}|{{ post.categoryTitles }}|{{ post.tagTitles }}|{{ post.url }}</p>",
          ),
          textBlock(
            "settings-sources",
            "<p>{{ settings.siteName }}|{{ settings.contactEmail }}|{{ settings.organizationName }}|{{ settings.organizationFounder }}|{{ settings.organizationFoundingDate }}|{{ settings.organizationAddress }}|{{ settings.siteUrl }}|{{ settings.social.youtube }}</p>",
          ),
          {
            type: "Image",
            props: {
              id: "cover",
              image: { kind: "dynamic", sourceKey: "post.cover" },
            },
          },
          {
            type: "Button",
            props: {
              id: "cta",
              button: {
                variant: "primary",
                link: {
                  type: "dynamic",
                  sourceKey: "post.url",
                  label: "Read {{ post.title }}",
                },
              },
            },
          },
        ],
      } as unknown as PrismaJson.PuckData,
    });
    await assignDefault(TemplatePageType.POST_DETAIL, template.id);

    const html = await renderNode(await Page(postProps(post.slug)));

    expect(html).toContain("Inventory post title");
    expect(html).toContain("Inventory post title description");
    expect(html).toContain(formatDate({ date: new Date("2025-01-01T00:00:00Z") }));
    expect(html).toContain("Ada Lovelace");
    expect(html).toContain(category.category.title);
    expect(html).toContain("Inventory tag");
    expect(html).toContain(`/${post.slug}/`);
    expect(html).toContain("Inventory site");
    expect(html).toContain("hello@inventory.example");
    expect(html).toContain("Inventory org");
    expect(html).toContain("Founder Name");
    expect(html).toContain("1999");
    expect(html).toContain("Via Inventario 1");
    expect(html).toContain("https://inventory.example");
    expect(html).toContain("https://youtube.com/@inventory");
    expect(html).toContain('alt="Post cover"');
    expect(html).toContain('src="/media/');
    expect(html).toContain("Read Inventory post title");
    expect(html).not.toContain("{{");
  });

  it("renders product detail sources and the product's own metadata", async () => {
    const product = await createProduct({
      title: "Inventory product",
      descriptionText: "Inventory description",
    });
    const version = await db.productVersion.findFirstOrThrow({
      where: { rootId: product.rootId },
    });
    const category = await db.productCategory.update({
      where: { id: product.categoryId },
      data: { description: "Inventory category description" },
    });
    const cover = await createMedia("Product cover");
    const galleryFirst = await createMedia("Gallery first");
    const gallerySecond = await createMedia("Gallery second");
    await db.productVersion.update({
      where: { id: version.id },
      data: {
        imageCoverId: cover.id,
        discountedPrice: 19.9,
        gallery: {
          create: [
            { mediaId: gallerySecond.id, sort: 2 },
            { mediaId: galleryFirst.id, sort: 1 },
          ],
        },
      },
    });

    const template = await createTemplate({
      pageType: TemplatePageType.PRODUCT_DETAIL,
      document: {
        root: {},
        content: [
          textBlock(
            "sources",
            "<p>{{ product.title }}|{{ product.price }}|{{ product.discountedPrice }}|{{ product.isFree }}|{{ product.categoryTitle }}|{{ product.metadata.platform }}|{{ product.metadata.seats }}|{{ product.metadata.isOpen }}|{{ product.url }}|{{ product.categoryUrl }}</p>",
          ),
          {
            type: "Image",
            props: {
              id: "cover",
              image: { kind: "dynamic", sourceKey: "product.cover" },
            },
          },
          {
            type: "Image",
            props: {
              id: "gallery",
              image: {
                kind: "dynamic",
                sourceKey: "product.firstGalleryImage",
              },
            },
          },
        ],
      } as unknown as PrismaJson.PuckData,
    });
    await assignDefault(TemplatePageType.PRODUCT_DETAIL, template.id);

    const html = await renderNode(
      await ProductPage(productProps(product.categorySlug, product.slug)),
    );
    const text = html.replaceAll("&nbsp;", "\u00a0");

    expect(html).toContain("Inventory product");
    expect(text).toContain(formatPrice(49));
    expect(text).toContain(formatPrice(19.9));
    expect(html).toContain(category.title);
    expect(html).toContain("Zoom");
    expect(html).toContain("20");
    expect(html).toContain("Aperto");
    expect(html).toContain(`/shop/${product.categorySlug}/${product.slug}/`);
    expect(html).toContain(`/shop/${product.categorySlug}/`);
    expect(html).toContain('alt="Product cover"');
    expect(html).toContain('alt="Gallery first"');
    expect(html).not.toContain('alt="Gallery second"');
  });

  it("keeps hostile entity content inert and rejects unsafe dynamic URLs end to end", async () => {
    const hostileTitle =
      `<img src=x onerror="alert(1)"> <script>alert(2)</script>`;
    const post = await createPost({
      title: hostileTitle,
      bodyText: "Hostile body",
    });

    await db.settings.update({
      where: { id: settingsId },
      data: {
        siteUrl: "javascript:alert(1)",
        logoUrl: "javascript:alert(1)",
      },
    });

    const template = await createTemplate({
      pageType: TemplatePageType.POST_DETAIL,
      document: {
        root: {},
        content: [
          textBlock("title", "<p>{{ post.title }} | {{ post.typo }}</p>"),
          {
            type: "Image",
            props: {
              id: "logo",
              image: { kind: "dynamic", sourceKey: "settings.logoUrl" },
            },
          },
          {
            type: "Button",
            props: {
              id: "cta",
              button: {
                variant: "primary",
                link: {
                  type: "dynamic",
                  sourceKey: "settings.siteUrl",
                  label: "Read {{ post.title }}",
                },
              },
            },
          },
        ],
      } as unknown as PrismaJson.PuckData,
    });
    await assignDefault(TemplatePageType.POST_DETAIL, template.id);

    const html = stripJsonLd(
      await renderNode(await Page(postProps(post.slug))),
    );

    expect(html).not.toContain('<script>alert(2)</script>');
    expect(html).not.toContain("<img src=x");
    expect(html).not.toContain("javascript:");
    expect(html).not.toContain('href="javascript');
    expect(html).toContain("{{ post.typo }}");
    expect(html).toContain("Read");
  });

  it("renders every archive source on both archive routes", async () => {
    const postCategory = await db.category.create({
      data: {
        title: "Inventory blog category",
        slug: unique("cat"),
        description: "Inventory blog description",
      },
    });
    created.categories.push(postCategory.id);
    await createPost({
      title: "Archive post",
      bodyText: "Body",
      categoryId: postCategory.id,
    });
    const blogTemplate = await createTemplate({
      pageType: TemplatePageType.POST_CATEGORY_ARCHIVE,
      document: {
        root: {},
        content: [
          textBlock(
            "sources",
            "<p>{{ category.title }}|{{ category.description }}|{{ category.url }}</p>",
          ),
        ],
      } as unknown as PrismaJson.PuckData,
    });
    await assignDefault(TemplatePageType.POST_CATEGORY_ARCHIVE, blogTemplate.id);

    const blogHtml = await renderNode(
      await BlogPage({
        params: Promise.resolve({ slug: postCategory.slug }),
        searchParams: Promise.resolve({}),
      }),
    );

    expect(blogHtml).toContain("Inventory blog category");
    expect(blogHtml).toContain("Inventory blog description");
    expect(blogHtml).toContain(`/blog/${postCategory.slug}/`);

    const product = await createProduct({
      title: "Archive product",
      descriptionText: "Body",
    });
    await db.productCategory.update({
      where: { id: product.categoryId },
      data: {
        title: "Inventory shop category",
        description: "Inventory shop description",
      },
    });
    const productTemplate = await createTemplate({
      pageType: TemplatePageType.PRODUCT_CATEGORY_ARCHIVE,
      document: {
        root: {},
        content: [
          textBlock(
            "sources",
            "<p>{{ category.title }}|{{ category.description }}|{{ category.url }}</p>",
          ),
        ],
      } as unknown as PrismaJson.PuckData,
    });
    await assignDefault(
      TemplatePageType.PRODUCT_CATEGORY_ARCHIVE,
      productTemplate.id,
    );

    const productHtml = await renderNode(
      await ShopCategoryPage(shopCategoryProps(product.categorySlug)),
    );

    expect(productHtml).toContain("Inventory shop category");
    expect(productHtml).toContain("Inventory shop description");
    expect(productHtml).toContain(`/shop/${product.categorySlug}/`);
  });
});

describe("SEO regression", () => {
  it("returns identical post metadata with and without an assigned template", async () => {
    await db.settings.update({
      where: { id: settingsId },
      data: { siteUrl: "https://seo-test.example" },
    });
    const post = await createPost({
      title: "SEO post title",
      bodyText: "SEO body",
      seoTitle: "SEO metadata title",
    });

    const withoutTemplate = await generatePostMetadata(postProps(post.slug));

    const template = await createTemplate({
      pageType: TemplatePageType.POST_DETAIL,
      document: templateDocument("seo-template-marker") as unknown as PrismaJson.PuckData,
    });
    await assignDefault(TemplatePageType.POST_DETAIL, template.id);

    const withTemplate = await generatePostMetadata(postProps(post.slug));

    expect(withTemplate).toEqual(withoutTemplate);
    expect(withTemplate?.title).toBe("SEO metadata title");
  });

  it("returns identical product metadata with and without an assigned template", async () => {
    await db.settings.update({
      where: { id: settingsId },
      data: { siteUrl: "https://seo-test.example" },
    });
    const product = await createProduct({
      title: "SEO product title",
      descriptionText: "SEO product description",
      withSeo: true,
    });

    const withoutTemplate = await generateProductMetadata(
      productProps(product.categorySlug, product.slug),
    );

    const template = await createTemplate({
      pageType: TemplatePageType.PRODUCT_DETAIL,
      document: templateDocument("seo-product-template-marker") as unknown as PrismaJson.PuckData,
    });
    await assignDefault(TemplatePageType.PRODUCT_DETAIL, template.id);

    const withTemplate = await generateProductMetadata(
      productProps(product.categorySlug, product.slug),
    );

    expect(withTemplate).toEqual(withoutTemplate);
    expect(withTemplate?.title).toBe("Product SEO SEO product title");
  });

  it("returns identical product category metadata with and without an assigned template", async () => {
    await db.settings.update({
      where: { id: settingsId },
      data: { siteUrl: "https://seo-test.example" },
    });
    const product = await createProduct({
      title: "SEO category product",
      descriptionText: "SEO category description",
    });
    const seo = await createSeo("SEO shop category title");
    await db.productCategory.update({
      where: { id: product.categoryId },
      data: { seoId: seo.id },
    });

    const withoutTemplate = await generateShopCategoryMetadata(
      shopCategoryProps(product.categorySlug),
    );

    const template = await createTemplate({
      pageType: TemplatePageType.PRODUCT_CATEGORY_ARCHIVE,
      document: templateDocument("seo-shop-category-marker") as unknown as PrismaJson.PuckData,
    });
    await assignDefault(TemplatePageType.PRODUCT_CATEGORY_ARCHIVE, template.id);

    const withTemplate = await generateShopCategoryMetadata(
      shopCategoryProps(product.categorySlug),
    );

    expect(withTemplate).toEqual(withoutTemplate);
    expect(withTemplate?.title).toBe("SEO shop category title");
  });

  it("returns identical blog category metadata with and without an assigned template", async () => {
    await db.settings.update({
      where: { id: settingsId },
      data: { siteUrl: "https://seo-test.example" },
    });
    const category = await db.category.create({
      data: { title: "SEO blog category", slug: unique("seo-cat") },
    });
    created.categories.push(category.id);
    const seo = await createSeo("SEO blog category title");
    await db.category.update({
      where: { id: category.id },
      data: { seoId: seo.id },
    });

    const withoutTemplate = await generateBlogMetadata({
      params: Promise.resolve({ slug: category.slug }),
      searchParams: Promise.resolve({}),
    });

    const template = await createTemplate({
      pageType: TemplatePageType.POST_CATEGORY_ARCHIVE,
      document: templateDocument("seo-blog-category-marker") as unknown as PrismaJson.PuckData,
    });
    await assignDefault(TemplatePageType.POST_CATEGORY_ARCHIVE, template.id);

    const withTemplate = await generateBlogMetadata({
      params: Promise.resolve({ slug: category.slug }),
      searchParams: Promise.resolve({}),
    });

    expect(withTemplate).toEqual(withoutTemplate);
    expect(withTemplate?.title).toBe("SEO blog category title");
  });
});

describe("legacy parity on templated pages", () => {
  async function seedSettings() {
    await db.settings.update({
      where: { id: settingsId },
      data: {
        siteUrl: "https://parity.example",
        siteName: "Parity Site",
        organizationName: "Parity Org",
        logoUrl: "https://cdn.parity.example/logo.png",
        contactEmail: "hello@parity.example",
        defaultCountry: "IT",
        locale: "it-IT",
      },
    });
  }

  function templateWithBody(marker: string) {
    return {
      root: {},
      content: [
        textBlock("title", `<p>{{ post.title }} ${marker}</p>`),
        { type: "PostBody", props: { id: "body" } },
      ],
    };
  }

  it("emits the same BlogPosting and FAQPage JSON-LD on a templated post detail", async () => {
    await seedSettings();
    const post = await createPost({
      title: "Parity post",
      bodyText: "Parity body",
      seoTitle: "Parity post SEO",
    });
    const cover = await createMedia("Parity post cover");
    const author = await db.user.create({
      data: {
        firstName: "Ada",
        lastName: "Lovelace",
        email: `${unique("parity-author")}@example.test`,
      },
    });
    created.users.push(author.id);
    await db.postVersion.update({
      where: { id: post.versionId },
      data: {
        imageCoverId: cover.id,
        authors: { create: { userId: author.id, sort: 0 } },
        faqs: {
          create: [
            {
              question: "Parity question",
              answer: "Parity answer",
              sort: 0,
            },
          ],
        },
        tiptapBodyData: {
          type: "doc",
          content: [
            {
              type: "paragraph",
              content: [{ type: "text", text: "Parity body" }],
            },
            {
              type: "image",
              attrs: { src: "https://cdn.parity.example/body.jpg", alt: "Body" },
            },
          ],
        },
      },
    });

    const hardCodedHtml = await renderNode(await Page(postProps(post.slug)));
    const hardCoded = extractJsonLd(hardCodedHtml);

    const template = await createTemplate({
      pageType: TemplatePageType.POST_DETAIL,
      document: templateWithBody(
        "{{ post.title }} application/ld+json </script><script type=\"application/ld+json\">{\"@type\":\"Fake\"}</script>",
      ) as unknown as PrismaJson.PuckData,
    });
    await assignDefault(TemplatePageType.POST_DETAIL, template.id);

    const templatedHtml = await renderNode(await Page(postProps(post.slug)));
    const templated = extractJsonLd(templatedHtml);

    expect(templated).toEqual(hardCoded);
    expect(templated.map((entry) => entry["@type"])).toEqual([
      "BlogPosting",
      "FAQPage",
    ]);
    expect(hardCodedHtml).not.toContain('"@type":"Fake"');
    expect(templatedHtml).not.toContain('"@type":"Fake"');
  });

  it("emits the same Product, BreadcrumbList and FAQPage JSON-LD on a templated product detail", async () => {
    await seedSettings();
    const product = await createProduct({
      title: "Parity product",
      descriptionText: "Parity product description",
      withSeo: true,
    });
    await db.productRoot.update({
      where: { id: product.rootId },
      data: { type: ProductType.EBOOK },
    });
    const cover = await createMedia("Parity product cover");
    const galleryImage = await createMedia("Parity product gallery");
    await db.productVersion.update({
      where: { id: product.versionId },
      data: {
        metadata: {
          type: "EBOOK",
          edition: "First",
          publishedAt: null,
          author: null,
          formats: [
            {
              type: EbookType.PDF,
              url: "/media/parity-ebook.pdf",
              size: 1024,
              pages: 120,
            },
          ],
        },
        imageCoverId: cover.id,
        gallery: { create: [{ mediaId: galleryImage.id, sort: 1 }] },
        faqs: {
          create: [
            {
              question: "Product parity question",
              answer: "Product parity answer",
              sort: 0,
            },
          ],
        },
      },
    });

    const hardCodedHtml = await renderNode(
      await ProductPage(productProps(product.categorySlug, product.slug)),
    );
    const hardCoded = extractJsonLd(hardCodedHtml);

    const template = await createTemplate({
      pageType: TemplatePageType.PRODUCT_DETAIL,
      document: {
        root: {},
        content: [
          textBlock("title", "<p>{{ product.title }} product-template-marker</p>"),
          { type: "PostBody", props: { id: "body" } },
        ],
      } as unknown as PrismaJson.PuckData,
    });
    await assignDefault(TemplatePageType.PRODUCT_DETAIL, template.id);

    const templatedHtml = await renderNode(
      await ProductPage(productProps(product.categorySlug, product.slug)),
    );
    const templated = extractJsonLd(templatedHtml);

    expect(templated).toEqual(hardCoded);
    expect(templated.map((entry) => entry["@type"])).toEqual([
      "Product",
      "BreadcrumbList",
      "FAQPage",
    ]);
  });

  it("emits the same Course, Event, BreadcrumbList and FAQPage JSON-LD on a templated webinar", async () => {
    await seedSettings();
    const product = await createProduct({
      title: "Parity webinar",
      descriptionText: "Parity webinar description",
      withSeo: true,
    });
    await db.productVersion.update({
      where: { id: product.versionId },
      data: {
        metadata: {
          type: "WEBINAR",
          seats: 20,
          platform: "Zoom",
          isOpen: true,
          lessons: [
            {
              title: "Lesson one",
              date: "2026-09-07",
              startTime: "10:00",
              endTime: "12:00",
            },
          ],
        },
        faqs: {
          create: [
            {
              question: "Webinar parity question",
              answer: "Webinar parity answer",
              sort: 0,
            },
          ],
        },
      },
    });

    const hardCodedHtml = await renderNode(
      await ProductPage(productProps(product.categorySlug, product.slug)),
    );
    const hardCoded = extractJsonLd(hardCodedHtml);

    const template = await createTemplate({
      pageType: TemplatePageType.PRODUCT_DETAIL,
      document: {
        root: {},
        content: [
          textBlock("title", "<p>{{ product.title }} webinar-template-marker</p>"),
          { type: "PostBody", props: { id: "body" } },
        ],
      } as unknown as PrismaJson.PuckData,
    });
    await assignDefault(TemplatePageType.PRODUCT_DETAIL, template.id);

    const templatedHtml = await renderNode(
      await ProductPage(productProps(product.categorySlug, product.slug)),
    );
    const templated = extractJsonLd(templatedHtml);

    expect(templated).toEqual(hardCoded);
    expect(templated.map((entry) => entry["@type"])).toEqual([
      "Course",
      "Event",
      "BreadcrumbList",
      "FAQPage",
    ]);
  });

  it("emits the same ItemList JSON-LD on a templated post category archive", async () => {
    await seedSettings();
    const category = await db.category.create({
      data: { title: `Parity blog ${unique("cat")}`, slug: unique("cat") },
    });
    created.categories.push(category.id);
    const otherCategory = await db.category.create({
      data: { title: `Other blog ${unique("cat")}`, slug: unique("cat") },
    });
    created.categories.push(otherCategory.id);
    const post = await createPost({
      title: "Category parity post",
      bodyText: "Body",
      categoryId: category.id,
    });
    await createPost({
      title: "Other category post",
      bodyText: "Body",
      categoryId: otherCategory.id,
    });

    const hardCodedHtml = await renderNode(
      await BlogPage({
        params: Promise.resolve({ slug: category.slug }),
        searchParams: Promise.resolve({}),
      }),
    );
    const hardCoded = extractJsonLd(hardCodedHtml);

    const template = await createTemplate({
      pageType: TemplatePageType.POST_CATEGORY_ARCHIVE,
      document: {
        root: {},
        content: [
          textBlock("title", "<p>{{ category.title }}</p>"),
          {
            type: "LatestPosts",
            props: {
              id: "listing",
              content: { limit: 12, categorySlug: otherCategory.slug },
            },
          },
        ],
      } as unknown as PrismaJson.PuckData,
    });
    await assignDefault(TemplatePageType.POST_CATEGORY_ARCHIVE, template.id);

    const templatedHtml = await renderNode(
      await BlogPage({
        params: Promise.resolve({ slug: category.slug }),
        searchParams: Promise.resolve({}),
      }),
    );
    const templated = extractJsonLd(templatedHtml);

    expect(templated).toEqual(hardCoded);
    expect(templated.map((entry) => entry["@type"])).toEqual(["ItemList"]);
    const items = templated[0]?.itemListElement as
      | Array<Record<string, unknown>>
      | undefined;
    expect(items?.map((item) => item.name)).toEqual([post.title]);
  });

  it("emits the same BreadcrumbList JSON-LD on a templated product category archive", async () => {
    await seedSettings();
    const product = await createProduct({
      title: "Category parity product",
      descriptionText: "Body",
    });

    const hardCodedHtml = await renderNode(
      await ShopCategoryPage(shopCategoryProps(product.categorySlug)),
    );
    const hardCoded = extractJsonLd(hardCodedHtml);

    const template = await createTemplate({
      pageType: TemplatePageType.PRODUCT_CATEGORY_ARCHIVE,
      document: {
        root: {},
        content: [textBlock("title", "<p>{{ category.title }}</p>")],
      } as unknown as PrismaJson.PuckData,
    });
    await assignDefault(
      TemplatePageType.PRODUCT_CATEGORY_ARCHIVE,
      template.id,
    );

    const templatedHtml = await renderNode(
      await ShopCategoryPage(shopCategoryProps(product.categorySlug)),
    );
    const templated = extractJsonLd(templatedHtml);

    expect(templated).toEqual(hardCoded);
    expect(templated.map((entry) => entry["@type"])).toEqual([
      "BreadcrumbList",
    ]);
  });

  it("normalizes the templated post body with active, included ad blocks and leaves product bodies raw", async () => {
    await seedSettings();
    const post = await createPost({
      title: "Ad parity post",
      bodyText: "Body paragraph marker",
    });
    const tag = await db.tag.create({
      data: { title: "Ad parity tag", slug: unique("tag") },
    });
    created.tags.push(tag.id);
    await db.postVersion.update({
      where: { id: post.versionId },
      data: { tags: { connect: { id: tag.id } } },
    });
    await db.postVersion.update({
      where: { id: post.versionId },
      data: {
        tiptapBodyData: {
          type: "doc",
          content: [
            {
              type: "paragraph",
              content: [{ type: "text", text: "Body paragraph marker" }],
            },
          ],
        },
      },
    });

    await createAdBlock({
      title: "Public Before Ad",
      placement: AdPositionPlacement.BEFORE,
    });
    await createAdBlock({
      title: "Public After Ad",
      placement: AdPositionPlacement.AFTER,
    });
    await createAdBlock({ title: "Public Short Ad", minWords: 9999 });
    await createAdBlock({
      title: "Public Excluded Post Ad",
      excludedPostIds: [post.rootId],
    });
    await createAdBlock({
      title: "Public Excluded Category Ad",
      excludedCategoryIds: [post.categoryId],
    });
    await createAdBlock({
      title: "Public Excluded Tag Ad",
      excludedTagIds: [tag.id],
    });

    const hardCodedHtml = await renderNode(await Page(postProps(post.slug)));
    const template = await createTemplate({
      pageType: TemplatePageType.POST_DETAIL,
      document: templateWithBody("ad-template-marker") as unknown as PrismaJson.PuckData,
    });
    await assignDefault(TemplatePageType.POST_DETAIL, template.id);
    const templatedHtml = await renderNode(await Page(postProps(post.slug)));

    for (const html of [hardCodedHtml, templatedHtml]) {
      expect(html).toContain("Public Before Ad");
      expect(html).toContain("Public After Ad");
      expect(html).toContain("Body paragraph marker");
      expect(html.indexOf("Public Before Ad")).toBeLessThan(
        html.indexOf("Body paragraph marker"),
      );
      expect(html.indexOf("Public After Ad")).toBeGreaterThan(
        html.indexOf("Body paragraph marker"),
      );
      expect(html.match(/>Public Before Ad</g)).toHaveLength(1);
      expect(html.match(/>Public After Ad</g)).toHaveLength(1);
      expect(html).not.toContain("Public Short Ad");
      expect(html).not.toContain("Public Excluded Post Ad");
      expect(html).not.toContain("Public Excluded Category Ad");
      expect(html).not.toContain("Public Excluded Tag Ad");
    }

    // Product bodies stay raw even while an active campaign would match a post.
    const product = await createProduct({
      title: "Raw product body",
      descriptionText: "Raw product description marker",
    });
    const productTemplate = await createTemplate({
      pageType: TemplatePageType.PRODUCT_DETAIL,
      document: {
        root: {},
        content: [{ type: "PostBody", props: { id: "body" } }],
      } as unknown as PrismaJson.PuckData,
    });
    await assignDefault(TemplatePageType.PRODUCT_DETAIL, productTemplate.id);
    const productHtml = await renderNode(
      await ProductPage(productProps(product.categorySlug, product.slug)),
    );
    expect(productHtml).toContain("Raw product description marker");
    expect(productHtml).not.toContain("Public Before Ad");
    expect(productHtml).not.toContain("Public After Ad");
  });

  it("keeps the post category archive redirect to /blog when a template is assigned", async () => {
    const category = await db.category.create({
      data: { title: `Empty blog ${unique("cat")}`, slug: unique("cat") },
    });
    created.categories.push(category.id);

    await expectRedirect(
      BlogPage({
        params: Promise.resolve({ slug: category.slug }),
        searchParams: Promise.resolve({}),
      }),
      "/blog",
    );

    const template = await createTemplate({
      pageType: TemplatePageType.POST_CATEGORY_ARCHIVE,
      document: {
        root: {},
        content: [textBlock("title", "<p>{{ category.title }}</p>")],
      } as unknown as PrismaJson.PuckData,
    });
    await assignDefault(TemplatePageType.POST_CATEGORY_ARCHIVE, template.id);

    await expectRedirect(
      BlogPage({
        params: Promise.resolve({ slug: category.slug }),
        searchParams: Promise.resolve({}),
      }),
      "/blog",
    );
  });

  it("keeps the product category archive redirect to /shop/ebooks when a template is assigned", async () => {
    const category = await db.productCategory.create({
      data: { title: `Empty shop ${unique("shop")}`, slug: unique("shop") },
    });
    created.productCategories.push(category.id);

    await expectRedirect(
      ShopCategoryPage(shopCategoryProps(category.slug)),
      "/shop/ebooks",
    );

    const template = await createTemplate({
      pageType: TemplatePageType.PRODUCT_CATEGORY_ARCHIVE,
      document: {
        root: {},
        content: [textBlock("title", "<p>{{ category.title }}</p>")],
      } as unknown as PrismaJson.PuckData,
    });
    await assignDefault(
      TemplatePageType.PRODUCT_CATEGORY_ARCHIVE,
      template.id,
    );

    await expectRedirect(
      ShopCategoryPage(shopCategoryProps(category.slug)),
      "/shop/ebooks",
    );
  });
});


describe("Widget sidebar block on templated pages", () => {
  it("renders enabled POST_SIDEBAR widgets in sort order with the viewed post categories", async () => {
    const viewedCategory = await db.category.create({
      data: { title: `Viewed ${unique("cat")}`, slug: unique("cat") },
    });
    const otherCategory = await db.category.create({
      data: { title: `Other ${unique("cat")}`, slug: unique("cat") },
    });
    created.categories.push(viewedCategory.id, otherCategory.id);

    const viewed = await createPost({
      title: "Viewed sidebar post",
      bodyText: "Viewed body",
      categoryId: viewedCategory.id,
    });
    await createPost({
      title: "Same category story",
      bodyText: "Same body",
      categoryId: viewedCategory.id,
    });
    await createPost({
      title: "Other category story",
      bodyText: "Other body",
      categoryId: otherCategory.id,
    });

    await createSidebarWidget({
      name: `disabled-${unique("widget")}`,
      sort: 0,
      type: WidgetType.POST,
      isEnabled: false,
      metadata: {
        label: "Disabled widget",
        type: WidgetType.POST,
        postType: WidgetPostType.ALL,
        posts: [],
        categoryFilter: WidgetPostCategoryFilter.ALL,
        categories: [],
        limit: 10,
      },
    });
    await createSidebarWidget({
      name: `all-${unique("widget")}`,
      sort: 1,
      type: WidgetType.POST,
      metadata: {
        label: "All stories",
        type: WidgetType.POST,
        postType: WidgetPostType.ALL,
        posts: [],
        categoryFilter: WidgetPostCategoryFilter.ALL,
        categories: [],
        limit: 10,
      },
    });
    await createSidebarWidget({
      name: `current-${unique("widget")}`,
      sort: 2,
      type: WidgetType.POST,
      metadata: {
        label: "Current category stories",
        type: WidgetType.POST,
        postType: WidgetPostType.ALL,
        posts: [],
        categoryFilter: WidgetPostCategoryFilter.CURRENT,
        categories: [],
        limit: 10,
      },
    });

    const template = await createTemplate({
      pageType: TemplatePageType.POST_DETAIL,
      document: {
        root: {},
        content: [
          { type: "WidgetSidebar", props: { id: "sidebar" } },
          textBlock("after", "<p>Sidebar template end</p>"),
        ],
      } as unknown as PrismaJson.PuckData,
    });
    await assignDefault(TemplatePageType.POST_DETAIL, template.id);

    const html = await renderNode(await Page(postProps(viewed.slug)));

    expect(html).not.toContain("Disabled widget");
    expect(html.indexOf("All stories")).toBeLessThan(
      html.indexOf("Current category stories"),
    );
    const currentSection = html.slice(
      html.indexOf("Current category stories"),
    );
    expect(currentSection).toContain("Same category story");
    expect(currentSection).not.toContain("Other category story");
    expect(html).toContain("Sidebar template end");
  });

  it("renders nothing publicly when no POST_SIDEBAR widget is enabled", async () => {
    const post = await createPost({
      title: "Empty sidebar post",
      bodyText: "Empty sidebar body",
    });
    await createSidebarWidget({
      name: `disabled-${unique("widget")}`,
      sort: 1,
      type: WidgetType.POST,
      isEnabled: false,
      metadata: {
        label: "Hidden sidebar widget",
        type: WidgetType.POST,
        postType: WidgetPostType.ALL,
        posts: [],
        categoryFilter: WidgetPostCategoryFilter.ALL,
        categories: [],
        limit: 10,
      },
    });
    const template = await createTemplate({
      pageType: TemplatePageType.POST_DETAIL,
      document: {
        root: {},
        content: [
          textBlock("before", "<p>No widgets template marker</p>"),
          { type: "WidgetSidebar", props: { id: "sidebar" } },
        ],
      } as unknown as PrismaJson.PuckData,
    });
    await assignDefault(TemplatePageType.POST_DETAIL, template.id);

    const html = await renderNode(await Page(postProps(post.slug)));

    expect(html).toContain("No widgets template marker");
    expect(html).not.toContain("Hidden sidebar widget");
    expect(html).not.toContain("Widget sidebar");
  });

  it("renders widgets without a post-category context on non-post-detail templates", async () => {
    const archiveCategory = await db.category.create({
      data: { title: `Archive ${unique("cat")}`, slug: unique("cat") },
    });
    const otherCategory = await db.category.create({
      data: { title: `Other ${unique("cat")}`, slug: unique("cat") },
    });
    created.categories.push(archiveCategory.id, otherCategory.id);
    await createPost({
      title: "Archive category story",
      bodyText: "Archive body",
      categoryId: archiveCategory.id,
    });
    await createPost({
      title: "Outside archive story",
      bodyText: "Outside body",
      categoryId: otherCategory.id,
    });
    await createSidebarWidget({
      name: `current-${unique("widget")}`,
      sort: 1,
      type: WidgetType.POST,
      metadata: {
        label: "Context filtered stories",
        type: WidgetType.POST,
        postType: WidgetPostType.ALL,
        posts: [],
        categoryFilter: WidgetPostCategoryFilter.CURRENT,
        categories: [],
        limit: 10,
      },
    });
    const template = await createTemplate({
      pageType: TemplatePageType.POST_CATEGORY_ARCHIVE,
      document: {
        root: {},
        content: [{ type: "WidgetSidebar", props: { id: "sidebar" } }],
      } as unknown as PrismaJson.PuckData,
    });
    await assignDefault(TemplatePageType.POST_CATEGORY_ARCHIVE, template.id);

    const html = await renderNode(
      await BlogPage({
        params: Promise.resolve({ slug: archiveCategory.slug }),
        searchParams: Promise.resolve({}),
      }),
    );

    expect(html).toContain("Context filtered stories");
    expect(html).toContain("Archive category story");
    expect(html).toContain("Outside archive story");
  });
});

describe("Post terms block on templated post detail", () => {
  it("renders the viewed post's tags and categories with the legacy links", async () => {
    const tagA = await db.tag.create({
      data: { title: "Noir tag", slug: unique("tag") },
    });
    const tagB = await db.tag.create({
      data: { title: "Essay tag", slug: unique("tag") },
    });
    created.tags.push(tagA.id, tagB.id);
    const firstCategory = await db.category.create({
      data: { title: "Cinema category", slug: unique("cat") },
    });
    const secondCategory = await db.category.create({
      data: { title: "Scrittura category", slug: unique("cat") },
    });
    created.categories.push(firstCategory.id, secondCategory.id);
    const post = await createPost({
      title: "Post with terms",
      bodyText: "Terms body",
    });
    await db.postVersion.update({
      where: { id: post.versionId },
      data: {
        categories: {
          deleteMany: {},
          create: [
            { categoryId: firstCategory.id, sort: 0 },
            { categoryId: secondCategory.id, sort: 1 },
          ],
        },
        tags: { connect: [{ id: tagA.id }, { id: tagB.id }] },
      },
    });
    const template = await createTemplate({
      pageType: TemplatePageType.POST_DETAIL,
      document: {
        root: {},
        content: [
          { type: "PostTerms", props: { id: "post-tags" } },
          {
            type: "PostTerms",
            props: {
              id: "post-categories",
              taxonomy: "categories",
              label: "Argomenti",
              showIcon: false,
            },
          },
        ],
      } as unknown as PrismaJson.PuckData,
    });
    await assignDefault(TemplatePageType.POST_DETAIL, template.id);

    const html = await renderNode(await Page(postProps(post.slug)));

    expect(html).toContain(">Tags</h6>");
    expect(html).toContain(">Argomenti</h6>");
    expect(html).toContain(">Noir tag<");
    expect(html).toContain(">Essay tag<");
    expect(html).toContain(`/blog/${tagA.slug}`);
    expect(html).toContain(`/blog/${tagB.slug}`);
    expect(html).toContain(">Cinema category<");
    expect(html).toContain(">Scrittura category<");
    expect(html).toContain(`/blog/${firstCategory.slug}`);
    expect(html).toContain(`/blog/${secondCategory.slug}`);
    expect(html.indexOf("Cinema category")).toBeLessThan(
      html.indexOf("Scrittura category"),
    );
  });

  it("renders nothing when the chosen taxonomy is empty", async () => {
    const post = await createPost({
      title: "Post without terms",
      bodyText: "No terms body",
    });
    await db.postVersion.update({
      where: { id: post.versionId },
      data: { categories: { deleteMany: {} } },
    });
    const template = await createTemplate({
      pageType: TemplatePageType.POST_DETAIL,
      document: {
        root: {},
        content: [
          textBlock("marker", "<p>Empty terms template marker</p>"),
          {
            type: "PostTerms",
            props: { id: "tags", label: "Empty tags heading" },
          },
          {
            type: "PostTerms",
            props: {
              id: "categories",
              taxonomy: "categories",
              label: "Empty categories heading",
            },
          },
        ],
      } as unknown as PrismaJson.PuckData,
    });
    await assignDefault(TemplatePageType.POST_DETAIL, template.id);

    const html = await renderNode(await Page(postProps(post.slug)));

    expect(html).toContain("Empty terms template marker");
    expect(html).not.toContain("Empty tags heading");
    expect(html).not.toContain("Empty categories heading");
    expect(html).not.toContain("Post terms");
  });

  it("escapes hostile tag and category titles end to end", async () => {
    const hostile = `<img src=x onerror="alert(1)"> <script>alert(2)</script>`;
    const tag = await db.tag.create({
      data: { title: hostile, slug: unique("tag") },
    });
    created.tags.push(tag.id);
    const category = await db.category.create({
      data: { title: hostile, slug: unique("cat") },
    });
    created.categories.push(category.id);
    const post = await createPost({
      title: "Hostile terms post",
      bodyText: "Hostile terms body",
      categoryId: category.id,
    });
    await db.postVersion.update({
      where: { id: post.versionId },
      data: { tags: { connect: [{ id: tag.id }] } },
    });
    const template = await createTemplate({
      pageType: TemplatePageType.POST_DETAIL,
      document: {
        root: {},
        content: [
          { type: "PostTerms", props: { id: "post-tags" } },
          {
            type: "PostTerms",
            props: { id: "post-categories", taxonomy: "categories" },
          },
        ],
      } as unknown as PrismaJson.PuckData,
    });
    await assignDefault(TemplatePageType.POST_DETAIL, template.id);

    const html = stripJsonLd(await renderNode(await Page(postProps(post.slug))));

    expect(html).not.toContain("<img src=x");
    expect(html).not.toContain("<script>alert(2)</script>");
    expect(html).toContain("&lt;img src=x");
    expect(html).toContain("&lt;script&gt;alert(2)&lt;/script&gt;");
  });
});

describe("Author box block on templated post detail", () => {
  async function createAuthor({
    firstName,
    lastName,
    bio,
    imageUrl,
  }: {
    firstName: string;
    lastName: string;
    bio: string | null;
    imageUrl: string | null;
  }) {
    const user = await db.user.create({
      data: {
        firstName,
        lastName,
        bio,
        imageUrl,
        email: `${unique("author")}@example.test`,
      },
    });
    created.users.push(user.id);
    return user;
  }

  it("renders a multi-author post's authors in editorial order with the plural heading", async () => {
    const first = await createAuthor({
      firstName: "Ada",
      lastName: "Lovelace",
      bio: "First author biography",
      imageUrl: "/media/ada.jpg",
    });
    const second = await createAuthor({
      firstName: "Grace",
      lastName: "Hopper",
      bio: "Second author biography",
      imageUrl: "/media/grace.jpg",
    });
    const post = await createPost({
      title: "Multi author post",
      bodyText: "Multi author body",
    });
    await db.postVersion.update({
      where: { id: post.versionId },
      data: {
        authors: {
          create: [
            { userId: second.id, sort: 1 },
            { userId: first.id, sort: 0 },
          ],
        },
      },
    });
    const template = await createTemplate({
      pageType: TemplatePageType.POST_DETAIL,
      document: {
        root: {},
        content: [{ type: "AuthorBox", props: { id: "author-box" } }],
      } as unknown as PrismaJson.PuckData,
    });
    await assignDefault(TemplatePageType.POST_DETAIL, template.id);

    const html = stripJsonLd(await renderNode(await Page(postProps(post.slug))));

    expect(html).toContain("Autori dell&#x27;articolo");
    expect(html).not.toContain("Autore dell&#x27;articolo");
    expect(html).toContain("Ada Lovelace");
    expect(html).toContain("Grace Hopper");
    expect(html).toContain("First author biography");
    expect(html).toContain("Second author biography");
    expect(html).toContain(encodeURIComponent("/media/ada.jpg"));
    expect(html).toContain(encodeURIComponent("/media/grace.jpg"));
    expect(html.indexOf("Ada Lovelace")).toBeLessThan(
      html.indexOf("Grace Hopper"),
    );
  });

  it("renders a single author with the singular heading", async () => {
    const author = await createAuthor({
      firstName: "Ada",
      lastName: "Lovelace",
      bio: "Single author biography",
      imageUrl: "/media/ada.jpg",
    });
    const post = await createPost({
      title: "Single author post",
      bodyText: "Single author body",
    });
    await db.postVersion.update({
      where: { id: post.versionId },
      data: { authors: { create: { userId: author.id, sort: 0 } } },
    });
    const template = await createTemplate({
      pageType: TemplatePageType.POST_DETAIL,
      document: {
        root: {},
        content: [{ type: "AuthorBox", props: { id: "author-box" } }],
      } as unknown as PrismaJson.PuckData,
    });
    await assignDefault(TemplatePageType.POST_DETAIL, template.id);

    const html = await renderNode(await Page(postProps(post.slug)));

    expect(html).toContain("Autore dell&#x27;articolo");
    expect(html).not.toContain("Autori dell&#x27;articolo");
    expect(html).toContain("Ada Lovelace");
    expect(html).toContain("Single author biography");
  });

  it("renders nothing when the post has no authors", async () => {
    const post = await createPost({
      title: "Authorless post",
      bodyText: "Authorless body",
    });
    const template = await createTemplate({
      pageType: TemplatePageType.POST_DETAIL,
      document: {
        root: {},
        content: [
          textBlock("marker", "<p>Empty authors template marker</p>"),
          { type: "AuthorBox", props: { id: "author-box" } },
        ],
      } as unknown as PrismaJson.PuckData,
    });
    await assignDefault(TemplatePageType.POST_DETAIL, template.id);

    const html = await renderNode(await Page(postProps(post.slug)));

    expect(html).toContain("Empty authors template marker");
    expect(html).not.toContain("Author box");
    expect(html).not.toContain("Autore dell&#x27;articolo");
    expect(html).not.toContain("Autori dell&#x27;articolo");
  });

  it("escapes hostile author names and biographies end to end", async () => {
    const hostile = `<img src=x onerror="alert(1)"> <script>alert(2)</script>`;
    const author = await createAuthor({
      firstName: hostile,
      lastName: hostile,
      bio: hostile,
      imageUrl: null,
    });
    const post = await createPost({
      title: "Hostile author post",
      bodyText: "Hostile author body",
    });
    await db.postVersion.update({
      where: { id: post.versionId },
      data: { authors: { create: { userId: author.id, sort: 0 } } },
    });
    const template = await createTemplate({
      pageType: TemplatePageType.POST_DETAIL,
      document: {
        root: {},
        content: [{ type: "AuthorBox", props: { id: "author-box" } }],
      } as unknown as PrismaJson.PuckData,
    });
    await assignDefault(TemplatePageType.POST_DETAIL, template.id);

    const html = stripJsonLd(await renderNode(await Page(postProps(post.slug))));

    expect(html).not.toContain("<img src=x");
    expect(html).not.toContain("<script>alert(2)</script>");
    expect(html).toContain("&lt;img src=x");
    expect(html).toContain("&lt;script&gt;alert(2)&lt;/script&gt;");
  });
});

describe("Newsletter block on templated post detail", () => {
  it("renders authored rich-text copy and resolves settings tokens", async () => {
    await db.settings.update({
      where: { id: settingsId },
      data: {
        siteName: "Route Newsletter Site",
        contactEmail: "newsletter@route.test",
      },
    });
    const post = await createPost({
      title: "Post with newsletter",
      bodyText: "Newsletter body",
    });
    const template = await createTemplate({
      pageType: TemplatePageType.POST_DETAIL,
      document: {
        root: {},
        content: [
          {
            type: "Newsletter",
            props: {
              id: "newsletter",
              content:
                '<h2>Newsletter copy {{ settings.siteName }}</h2><p>Read the <a href="/privacy/">Privacy Policy</a> of {{ settings.siteName }}.</p>',
              emailPlaceholder: "{{ settings.contactEmail }}",
              buttonLabel: "Join {{ settings.siteName }}",
              buttonVariant: "outline",
              formLocation: "post_sidebar",
            },
          },
        ],
      } as unknown as PrismaJson.PuckData,
    });
    await assignDefault(TemplatePageType.POST_DETAIL, template.id);

    const html = await renderNode(await Page(postProps(post.slug)));

    expect(html).toContain("Newsletter copy Route Newsletter Site");
    expect(html).toContain("Privacy Policy");
    expect(html).toContain('href="/privacy/"');
    expect(html).toContain("of Route Newsletter Site");
    expect(html).toContain('placeholder="newsletter@route.test"');
    expect(html).toContain("Join Route Newsletter Site");
    expect(html).toContain('data-variant="outline"');
    expect(html).not.toContain("{{ settings.");
  });

  it("resolves the default copy tokens against the Installation settings", async () => {
    await db.settings.update({
      where: { id: settingsId },
      data: {
        siteName: "Default Token Site",
        contactEmail: "default-token@route.test",
      },
    });
    const post = await createPost({
      title: "Post with default newsletter",
      bodyText: "Default newsletter body",
    });
    const template = await createTemplate({
      pageType: TemplatePageType.POST_DETAIL,
      document: {
        root: {},
        content: [{ type: "Newsletter", props: { id: "newsletter" } }],
      } as unknown as PrismaJson.PuckData,
    });
    await assignDefault(TemplatePageType.POST_DETAIL, template.id);

    const html = await renderNode(await Page(postProps(post.slug)));

    expect(html).toContain(
      "Entra nella community di sceneggiatori di Default Token Site",
    );
    expect(html).toContain(
      "Notizie sui laboratori e gli eventi Default Token Site",
    );
    expect(html).toContain('placeholder="mario.rossi@gmail.com"');
    expect(html).toContain("Sì, voglio scrivere meglio");
    expect(html).not.toContain("{{ settings.");
  });
});

describe("Widget sidebar block widget kinds", () => {
  it("renders category, product and social widgets through the legacy components", async () => {
    const post = await createPost({
      title: "Post with sidebar topics",
      bodyText: "Topics body",
    });
    const product = await createProduct({
      title: "Sidebar product title",
      descriptionText: "Sidebar product description",
    });
    await db.socialChannel.updateMany({
      where: { entityId: settingsId, entityType: "SITE", key: "YOUTUBE" },
      data: { url: "https://youtube.example/sidebar" },
    });
    await createSidebarWidget({
      name: `topics-${unique("widget")}`,
      sort: 1,
      type: WidgetType.CATEGORY,
      metadata: {
        label: "Blog topics",
        type: WidgetType.CATEGORY,
        categoryType: WidgetCategoryType.ALL,
        limit: 10,
      },
    });
    await createSidebarWidget({
      name: `products-${unique("widget")}`,
      sort: 2,
      type: WidgetType.PRODUCT,
      metadata: {
        label: "Sidebar products",
        type: WidgetType.PRODUCT,
        productType: WidgetProductType.ALL,
        products: [],
        limit: 10,
      },
    });
    await createSidebarWidget({
      name: `social-${unique("widget")}`,
      sort: 3,
      type: WidgetType.SOCIAL,
      metadata: {
        label: "Follow the site",
        type: WidgetType.SOCIAL,
        socials: [{ key: "YOUTUBE", isVisible: true, sort: 0 }],
      },
    });
    const template = await createTemplate({
      pageType: TemplatePageType.POST_DETAIL,
      document: {
        root: {},
        content: [{ type: "WidgetSidebar", props: { id: "sidebar" } }],
      } as unknown as PrismaJson.PuckData,
    });
    await assignDefault(TemplatePageType.POST_DETAIL, template.id);

    const html = await renderNode(await Page(postProps(post.slug)));

    expect(html).toContain("Blog topics");
    expect(html).toContain("Sidebar products");
    expect(html).toContain("Follow the site");
    expect(html).toContain("Sidebar product title");
    expect(html).toContain("https://youtube.example/sidebar");
    expect(html.indexOf("Blog topics")).toBeLessThan(
      html.indexOf("Sidebar products"),
    );
    expect(html.indexOf("Sidebar products")).toBeLessThan(
      html.indexOf("Follow the site"),
    );
    const categoryTitle = await db.category.findUniqueOrThrow({
      where: { id: post.categoryId },
      select: { title: true },
    });
    expect(html).toContain(categoryTitle.title);
  });
});
