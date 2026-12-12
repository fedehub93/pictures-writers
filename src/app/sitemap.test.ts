import { randomUUID } from "node:crypto";

import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";

import { ContentStatus, ProductType } from "@/generated/prisma";

import { db } from "@/shared/lib/db";

import { getSettings } from "@/data/settings";

import sitemap from "./sitemap";

const SITE_URL = "https://sitemap.example";

let settingsId: string;
let originalSiteUrl: string | null;
let originalHomePageId: string | null;

const postRootIds: string[] = [];
const pageRootIds: string[] = [];
const productRootIds: string[] = [];
const blogCategoryIds: string[] = [];
const tagIds: string[] = [];
const productCategoryIds: string[] = [];
const seoIds: string[] = [];

async function createPost(input: {
  title: string;
  published: boolean;
  canonicalUrl?: string;
}) {
  const slug = `post-${randomUUID()}`;
  const root = await db.postRoot.create({ data: { slug } });
  postRootIds.push(root.id);

  let seoId: string | null = null;
  if (input.canonicalUrl) {
    const seo = await db.seo.create({
      data: {
        title: input.title,
        canonicalUrl: input.canonicalUrl,
        version: 1,
      },
    });
    seoIds.push(seo.id);
    seoId = seo.id;
  }

  const version = await db.postVersion.create({
    data: {
      rootId: root.id,
      title: input.title,
      version: 1,
      status: ContentStatus.PUBLISHED,
      publishedAt: new Date("2026-03-04T00:00:00.000Z"),
      seoId,
    },
  });

  if (input.published) {
    await db.postRoot.update({
      where: { id: root.id },
      data: { liveVersionId: version.id, firstPublishedAt: new Date() },
    });
  }

  return { slug, versionId: version.id, rootId: root.id };
}

async function createPage(input: { title: string; published: boolean }) {
  const slug = `page-${randomUUID()}`;
  const root = await db.pageRoot.create({ data: { slug } });
  pageRootIds.push(root.id);

  const version = await db.pageVersion.create({
    data: {
      rootId: root.id,
      title: input.title,
      version: 1,
      status: ContentStatus.PUBLISHED,
    },
  });

  if (input.published) {
    await db.pageRoot.update({
      where: { id: root.id },
      data: { liveVersionId: version.id, firstPublishedAt: new Date() },
    });
  }

  return { slug, versionId: version.id, rootId: root.id };
}

async function createBlogCategory(input: {
  title: string;
  postVersionId: string;
}) {
  const slug = `category-${randomUUID()}`;
  const category = await db.category.create({
    data: { title: input.title, slug },
  });
  blogCategoryIds.push(category.id);

  await db.postCategory.create({
    data: {
      postId: input.postVersionId,
      categoryId: category.id,
      sort: 0,
    },
  });

  return { slug };
}

async function createTag(input: { title: string; postVersionId: string }) {
  const slug = `tag-${randomUUID()}`;
  const tag = await db.tag.create({ data: { title: input.title, slug } });
  tagIds.push(tag.id);

  await db.postVersion.update({
    where: { id: input.postVersionId },
    data: { tags: { connect: { id: tag.id } } },
  });

  return { slug };
}

async function createProduct(input: {
  title: string;
  published: boolean;
  withCategory: boolean;
}) {
  const slug = `product-${randomUUID()}`;
  const root = await db.productRoot.create({
    data: { slug, type: ProductType.SERVICE },
  });
  productRootIds.push(root.id);

  let categorySlug: string | null = null;
  let categoryId: string | null = null;
  if (input.withCategory) {
    categorySlug = `product-category-${randomUUID()}`;
    const category = await db.productCategory.create({
      data: { title: `Category ${categorySlug}`, slug: categorySlug },
    });
    productCategoryIds.push(category.id);
    categoryId = category.id;
  }

  const version = await db.productVersion.create({
    data: {
      rootId: root.id,
      title: input.title,
      version: 1,
      status: ContentStatus.PUBLISHED,
      price: 49,
      categoryId,
    },
  });

  if (input.published) {
    await db.productRoot.update({
      where: { id: root.id },
      data: { liveVersionId: version.id, firstPublishedAt: new Date() },
    });
  }

  return { slug, categorySlug };
}

beforeAll(async () => {
  const settings = await getSettings();
  settingsId = settings.id;
  originalSiteUrl = settings.siteUrl;
  originalHomePageId = settings.homePageId;
});

beforeEach(async () => {
  postRootIds.length = 0;
  pageRootIds.length = 0;
  productRootIds.length = 0;
  blogCategoryIds.length = 0;
  tagIds.length = 0;
  productCategoryIds.length = 0;
  seoIds.length = 0;

  await db.settings.update({
    where: { id: settingsId },
    data: { siteUrl: SITE_URL, homePageId: originalHomePageId },
  });
});

afterEach(async () => {
  // The Home reference is RESTRICT, so a Home root can only be deleted after
  // the reference is cleared.
  await db.settings.update({
    where: { id: settingsId },
    data: { homePageId: originalHomePageId },
  });

  if (postRootIds.length > 0) {
    await db.postRoot.deleteMany({ where: { id: { in: postRootIds } } });
  }
  if (pageRootIds.length > 0) {
    await db.pageRoot.deleteMany({ where: { id: { in: pageRootIds } } });
  }
  if (productRootIds.length > 0) {
    await db.productRoot.deleteMany({ where: { id: { in: productRootIds } } });
  }
  if (blogCategoryIds.length > 0) {
    await db.category.deleteMany({ where: { id: { in: blogCategoryIds } } });
  }
  if (tagIds.length > 0) {
    await db.tag.deleteMany({ where: { id: { in: tagIds } } });
  }
  if (productCategoryIds.length > 0) {
    await db.productCategory.deleteMany({
      where: { id: { in: productCategoryIds } },
    });
  }
  if (seoIds.length > 0) {
    await db.seo.deleteMany({ where: { id: { in: seoIds } } });
  }
});

afterAll(async () => {
  await db.settings.update({
    where: { id: settingsId },
    data: { siteUrl: originalSiteUrl, homePageId: originalHomePageId },
  });
});

describe("sitemap.xml", () => {
  it("generates every fixed entry from the platform, not from a brand path", async () => {
    const urls = (await sitemap()).map((entry) => entry.url);

    for (const brandPath of [
      "/about/",
      "/contatti/",
      "/feedback-gratuito-sceneggiatura/",
      "/policy/",
    ]) {
      expect(urls).not.toContain(`${SITE_URL}${brandPath}`);
    }
  });

  it("lists published posts, pages, products and categories, and nothing unpublished", async () => {
    const publishedPost = await createPost({
      title: "Published post",
      published: true,
    });
    const draftPost = await createPost({
      title: "Draft post",
      published: false,
    });
    const canonicalPost = await createPost({
      title: "Post with a canonical elsewhere",
      published: true,
      canonicalUrl: "https://elsewhere.example/original/",
    });

    const publishedPage = await createPage({
      title: "Published page",
      published: true,
    });
    const draftPage = await createPage({
      title: "Draft page",
      published: false,
    });

    const publishedProduct = await createProduct({
      title: "Published product",
      published: true,
      withCategory: true,
    });
    const draftProduct = await createProduct({
      title: "Draft product",
      published: false,
      withCategory: true,
    });
    const uncategorisedProduct = await createProduct({
      title: "Product with no category",
      published: true,
      withCategory: false,
    });

    const usedCategory = await createBlogCategory({
      title: "Category with a published post",
      postVersionId: publishedPost.versionId,
    });
    const emptyCategory = await createBlogCategory({
      title: "Category with no published post",
      postVersionId: draftPost.versionId,
    });
    const draftRevision = await db.postVersion.create({
      data: {
        rootId: publishedPost.rootId,
        title: "Draft revision of a published post",
        version: 2,
        status: ContentStatus.DRAFT,
      },
    });
    const draftRevisionCategory = await createBlogCategory({
      title: "Category attached only to a draft revision",
      postVersionId: draftRevision.id,
    });
    const usedTag = await createTag({
      title: "Tag with a published post",
      postVersionId: publishedPost.versionId,
    });
    const emptyTag = await createTag({
      title: "Tag with no published post",
      postVersionId: draftPost.versionId,
    });

    const urls = (await sitemap()).map((entry) => entry.url);

    expect(urls).toContain(`${SITE_URL}/`);
    expect(urls).toContain(`${SITE_URL}/blog/`);
    expect(urls).toContain(`${SITE_URL}/shop/`);
    expect(urls).toContain(`${SITE_URL}/${publishedPost.slug}/`);
    expect(urls).toContain(`${SITE_URL}/${publishedPage.slug}/`);
    expect(urls).toContain(
      `${SITE_URL}/shop/${publishedProduct.categorySlug}/${publishedProduct.slug}/`,
    );
    expect(urls).toContain(`${SITE_URL}/blog/${usedCategory.slug}/`);
    expect(urls).toContain(`${SITE_URL}/blog/${usedTag.slug}/`);
    expect(urls).toContain(`${SITE_URL}/shop/${publishedProduct.categorySlug}/`);

    expect(urls).not.toContain(`${SITE_URL}/${draftPost.slug}/`);
    expect(urls).not.toContain(`${SITE_URL}/${canonicalPost.slug}/`);
    expect(urls).not.toContain(`${SITE_URL}/${draftPage.slug}/`);
    expect(urls).not.toContain(
      `${SITE_URL}/shop/${draftProduct.categorySlug}/${draftProduct.slug}/`,
    );
    expect(urls).not.toContain(`${SITE_URL}/shop/${draftProduct.categorySlug}/`);
    expect(urls).not.toContain(`${SITE_URL}/blog/${emptyCategory.slug}/`);
    expect(urls).not.toContain(`${SITE_URL}/blog/${emptyTag.slug}/`);
    expect(urls).not.toContain(
      `${SITE_URL}/blog/${draftRevisionCategory.slug}/`,
    );
    expect(urls.some((url) => url.includes(uncategorisedProduct.slug))).toBe(
      false,
    );
    expect(urls.some((url) => url.includes("undefined"))).toBe(false);
  });

  it("lists the Home once as `/` and never at its internal slug", async () => {
    const home = await createPage({ title: "Home", published: true });
    await db.settings.update({
      where: { id: settingsId },
      data: { homePageId: home.rootId },
    });

    const urls = (await sitemap()).map((entry) => entry.url);

    expect(urls.filter((url) => url === `${SITE_URL}/`)).toHaveLength(1);
    // The exclusion follows the Installation reference, not the `home` slug:
    // this root keeps the arbitrary slug it was created with.
    expect(urls).not.toContain(`${SITE_URL}/${home.slug}/`);
  });

  it("reflects a publication made between two requests", async () => {
    await sitemap();

    const post = await createPost({ title: "Fresh post", published: true });

    const after = await sitemap();

    expect(after.map((entry) => entry.url)).toContain(
      `${SITE_URL}/${post.slug}/`,
    );
  });
});
