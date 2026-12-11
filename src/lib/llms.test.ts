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

import { buildLlmsFullTxt, buildLlmsTxt } from "./llms";

const SITE_URL = "https://llms.example";
const SITE_NAME = "Llms Example Installation";
const SITE_DESCRIPTION = "Editing and courses for screenwriters.";
const CONTACT_EMAIL = "hello@llms.example";

let settingsId: string;
let seoId: string;
let original: {
  siteName: string | null;
  siteUrl: string | null;
  contactEmail: string | null;
  description: string | null;
};

const postRootIds: string[] = [];
const pageRootIds: string[] = [];
const productRootIds: string[] = [];
const productCategoryIds: string[] = [];

async function createPost(input: {
  title: string;
  description?: string;
  published: boolean;
}) {
  const slug = `post-${randomUUID()}`;
  const root = await db.postRoot.create({ data: { slug } });
  postRootIds.push(root.id);

  const publishedAt = new Date("2026-02-03T00:00:00.000Z");
  const version = await db.postVersion.create({
    data: {
      rootId: root.id,
      title: input.title,
      description: input.description ?? null,
      version: 1,
      status: ContentStatus.PUBLISHED,
      publishedAt,
    },
  });

  if (input.published) {
    await db.postRoot.update({
      where: { id: root.id },
      data: { liveVersionId: version.id, firstPublishedAt: publishedAt },
    });
  }

  return { slug, title: input.title };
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

  return { slug, title: input.title };
}

async function createProduct(input: {
  title: string;
  price?: number | null;
  isFree?: boolean;
  published: boolean;
  categorySlug?: string;
}) {
  const category = input.categorySlug
    ? await db.productCategory.create({
        data: {
          title: `Category ${input.categorySlug}`,
          slug: input.categorySlug,
        },
      })
    : null;

  if (category) {
    productCategoryIds.push(category.id);
  }

  const slug = `product-${randomUUID()}`;
  const root = await db.productRoot.create({
    data: { slug, type: ProductType.SERVICE },
  });
  productRootIds.push(root.id);

  const version = await db.productVersion.create({
    data: {
      rootId: root.id,
      title: input.title,
      version: 1,
      status: ContentStatus.PUBLISHED,
      price: input.price ?? 49,
      isFree: input.isFree ?? false,
      categoryId: category?.id ?? null,
    },
  });

  if (input.published) {
    await db.productRoot.update({
      where: { id: root.id },
      data: { liveVersionId: version.id, firstPublishedAt: new Date() },
    });
  }

  return {
    slug,
    title: input.title,
    categorySlug: category?.slug ?? null,
    versionId: version.id,
  };
}

beforeAll(async () => {
  const settings = await getSettings();
  settingsId = settings.id;

  if (settings.seoId) {
    seoId = settings.seoId;
  } else {
    const seo = await db.seo.create({
      data: { title: settings.siteName ?? "Test Installation", version: 1 },
    });
    await db.settings.update({
      where: { id: settings.id },
      data: { seoId: seo.id },
    });
    seoId = seo.id;
  }

  original = {
    siteName: settings.siteName,
    siteUrl: settings.siteUrl,
    contactEmail: settings.contactEmail,
    description: settings.seo?.description ?? null,
  };
});

beforeEach(async () => {
  postRootIds.length = 0;
  pageRootIds.length = 0;
  productRootIds.length = 0;
  productCategoryIds.length = 0;

  await db.settings.update({
    where: { id: settingsId },
    data: {
      siteName: SITE_NAME,
      siteUrl: SITE_URL,
      contactEmail: CONTACT_EMAIL,
    },
  });
  await db.seo.update({
    where: { id: seoId },
    data: { description: SITE_DESCRIPTION },
  });
});

afterEach(async () => {
  if (postRootIds.length > 0) {
    await db.postRoot.deleteMany({ where: { id: { in: postRootIds } } });
  }
  if (pageRootIds.length > 0) {
    await db.pageRoot.deleteMany({ where: { id: { in: pageRootIds } } });
  }
  if (productRootIds.length > 0) {
    await db.productRoot.deleteMany({ where: { id: { in: productRootIds } } });
  }
  if (productCategoryIds.length > 0) {
    await db.productCategory.deleteMany({
      where: { id: { in: productCategoryIds } },
    });
  }
});

afterAll(async () => {
  await db.settings.update({
    where: { id: settingsId },
    data: {
      siteName: original.siteName,
      siteUrl: original.siteUrl,
      contactEmail: original.contactEmail,
    },
  });
  await db.seo.update({
    where: { id: seoId },
    data: { description: original.description },
  });
});

async function createFaq(
  productVersionId: string,
  question: string,
  answer: string,
) {
  await db.faq.create({
    data: { productId: productVersionId, question, answer, sort: 0 },
  });
}

describe("llms.txt", () => {
  it("carries the Installation's own name, description, contact and links", async () => {
    const page = await createPage({ title: "About us", published: true });
    const product = await createProduct({
      title: "Manuscript editing",
      price: 90,
      published: true,
      categorySlug: `editing-${randomUUID()}`,
    });

    const body = await buildLlmsTxt();

    expect(body.startsWith(`# ${SITE_NAME}`)).toBe(true);
    expect(body).toContain(`> ${SITE_DESCRIPTION}`);
    expect(body).toContain(`[${page.title}](${SITE_URL}/${page.slug}/)`);
    expect(body).toContain(
      `[${product.title}](${SITE_URL}/shop/${product.categorySlug}/${product.slug}/)`,
    );
    expect(body).toContain(`Email: ${CONTACT_EMAIL}`);
    expect(body).toContain(`[Home](${SITE_URL}/)`);
    expect(body).toContain(`[Blog](${SITE_URL}/blog/)`);
    expect(body).toContain(`[Shop](${SITE_URL}/shop/)`);
  });

  it("summarises published pages and products, and nothing unpublished", async () => {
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
      categorySlug: `published-${randomUUID()}`,
    });
    const draftProduct = await createProduct({
      title: "Draft product",
      published: false,
      categorySlug: `draft-${randomUUID()}`,
    });
    const uncategorisedProduct = await createProduct({
      title: "Product with no category",
      published: true,
    });

    const body = await buildLlmsTxt();

    expect(body).toContain(publishedPage.slug);
    expect(body).toContain(publishedProduct.slug);
    expect(body).not.toContain(draftPage.slug);
    expect(body).not.toContain(draftProduct.slug);
    expect(body).not.toContain(uncategorisedProduct.slug);
  });

  it("reflects a settings change between two requests", async () => {
    const before = await buildLlmsTxt();
    expect(before).toContain(SITE_NAME);

    await db.settings.update({
      where: { id: settingsId },
      data: { siteName: "Renamed Installation" },
    });

    const after = await buildLlmsTxt();

    expect(after.startsWith("# Renamed Installation")).toBe(true);
  });

  it("omits links until the canonical URL is recorded", async () => {
    await db.settings.update({
      where: { id: settingsId },
      data: { siteUrl: null },
    });
    await createPost({ title: "A published post", published: true });
    await createPage({ title: "About us", published: true });

    const body = await buildLlmsTxt();

    expect(body).toContain(`# ${SITE_NAME}`);
    expect(body).toContain(`> ${SITE_DESCRIPTION}`);
    expect(body).not.toContain("http");
  });
});

describe("llms-full.txt", () => {
  it("carries the Installation's own name, description, contact and full catalogue", async () => {
    const post = await createPost({
      title: "A published post",
      description: "What the post is about.",
      published: true,
    });
    const page = await createPage({ title: "About us", published: true });
    const product = await createProduct({
      title: "Free guide",
      isFree: true,
      published: true,
      categorySlug: `guides-${randomUUID()}`,
    });
    await createFaq(
      product.versionId,
      "Is the guide really free?",
      "Yes, it is a free download.",
    );

    const body = await buildLlmsFullTxt();

    expect(body.startsWith(`# ${SITE_NAME}`)).toBe(true);
    expect(body).toContain(`> ${SITE_DESCRIPTION}`);
    expect(body).toContain(`[${post.title}](${SITE_URL}/${post.slug}/)`);
    expect(body).toContain("What the post is about.");
    expect(body).toContain(`[${page.title}](${SITE_URL}/${page.slug}/)`);
    expect(body).toContain(
      `[${product.title}](${SITE_URL}/shop/${product.categorySlug}/${product.slug}/)`,
    );
    expect(body).toContain("Is the guide really free?");
    expect(body).toContain("Yes, it is a free download.");
    expect(body).toContain(`Email: ${CONTACT_EMAIL}`);
  });

  it("lists only published content", async () => {
    const publishedPost = await createPost({
      title: "Published post",
      published: true,
    });
    const draftPost = await createPost({
      title: "Draft post",
      published: false,
    });
    const draftPage = await createPage({
      title: "Draft page",
      published: false,
    });
    const uncategorisedProduct = await createProduct({
      title: "Product with no category",
      published: true,
    });

    const body = await buildLlmsFullTxt();

    expect(body).toContain(publishedPost.slug);
    expect(body).not.toContain(draftPost.slug);
    expect(body).not.toContain(draftPage.slug);
    expect(body).not.toContain(uncategorisedProduct.slug);
  });

  it("reflects a publication made between two requests", async () => {
    await buildLlmsFullTxt();

    const post = await createPost({
      title: "Freshly published",
      published: true,
    });

    const after = await buildLlmsFullTxt();

    expect(after).toContain(`[${post.title}](${SITE_URL}/${post.slug}/)`);
  });
});