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
  ContentStatus,
  ProductAcquisitionMode,
  ProductType,
  TemplateAssignmentScope,
  TemplatePageType,
} from "@/generated/prisma";
import { formatDate, formatPrice } from "@/shared/lib/format";
import { db } from "@/shared/lib/db";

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

  return { rootId: root.id, slug, title };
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

  it("renders an assigned post template with entity sources and the Post body, in authored order", async () => {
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

  it("renders an assigned product template with the product description in the Post body block", async () => {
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
    expect(postArchiveHtml).not.toContain(product.title);
    expect(postArchiveHtml).not.toContain(post.title);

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
    expect(productArchiveHtml).not.toContain(post.title);
    expect(productArchiveHtml).not.toContain(product.title);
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

    const html = await renderNode(await Page(postProps(post.slug)));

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
    await createPost({ title: "Archive post", bodyText: "Body" });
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
