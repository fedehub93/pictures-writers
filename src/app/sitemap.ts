import type { MetadataRoute } from "next";

import { ProductType } from "@/generated/prisma";

import { db } from "@/lib/db";
import { getSettings } from "@/data/settings";

import { publishedPageRootsWhere } from "@/modules/pages/server/published-page-roots";

/**
 * The sitemap is generated from the Installation's published content on every
 * request: the URLs are the ones the site actually serves, and a publish or an
 * unpublish is visible on the next fetch without a rebuild. The only fixed
 * entries are the platform's own listings (home, blog, shop); the pages an
 * Installation publishes come from its Page rows, so no customer's path is
 * written here.
 */
export const dynamic = "force-dynamic";

const SHOP_PRODUCT_TYPES = [
  ProductType.EBOOK,
  ProductType.WEBINAR,
  ProductType.SERVICE,
] as const;

async function publishedPosts(siteUrl: string): Promise<MetadataRoute.Sitemap> {
  const roots = await db.postRoot.findMany({
    where: { liveVersion: { isNot: null } },
    select: {
      slug: true,
      liveVersion: {
        select: {
          publishedAt: true,
          seo: { select: { canonicalUrl: true } },
        },
      },
    },
    orderBy: { firstPublishedAt: "desc" },
  });

  return roots.flatMap((root) => {
    const version = root.liveVersion;
    if (!version || version.seo?.canonicalUrl) return [];

    return [
      {
        url: `${siteUrl}/${root.slug}/`,
        lastModified: version.publishedAt ?? undefined,
        changeFrequency: "monthly" as const,
        priority: 1,
      },
    ];
  });
}

/**
 * Published Pages at their own slugs. The root referenced as the Home is
 * excluded: the front page is listed once as `/` below, never at its internal
 * slug (ADR-0052).
 */
async function publishedPages(
  siteUrl: string,
  homePageId: string | null,
): Promise<MetadataRoute.Sitemap> {
  const roots = await db.pageRoot.findMany({
    where: publishedPageRootsWhere(homePageId),
    select: {
      slug: true,
      liveVersion: {
        select: {
          publishedAt: true,
          updatedAt: true,
          seo: { select: { canonicalUrl: true } },
        },
      },
    },
    orderBy: { firstPublishedAt: "desc" },
  });

  return roots.flatMap((root) => {
    const version = root.liveVersion;
    if (!version || version.seo?.canonicalUrl) return [];

    return [
      {
        url: `${siteUrl}/${root.slug}/`,
        lastModified: version.publishedAt ?? version.updatedAt,
        changeFrequency: "monthly" as const,
        priority: 1,
      },
    ];
  });
}

async function publishedBlogCategories(
  siteUrl: string,
): Promise<MetadataRoute.Sitemap> {
  const categories = await db.category.findMany({
    where: {
      postCategories: {
        some: { post: { liveForRoot: { isNot: null } } },
      },
    },
    include: { seo: true },
    orderBy: { createdAt: "desc" },
  });

  return categories.flatMap((category) => {
    if (category.seo?.canonicalUrl) return [];

    return [
      {
        url: `${siteUrl}/blog/${category.slug}/`,
        lastModified: category.updatedAt,
        changeFrequency: "monthly" as const,
        priority: 1,
      },
    ];
  });
}

async function publishedBlogTags(
  siteUrl: string,
): Promise<MetadataRoute.Sitemap> {
  const tags = await db.tag.findMany({
    where: {
      postVersions: {
        some: { liveForRoot: { isNot: null } },
      },
    },
    include: { seo: true },
    orderBy: { createdAt: "desc" },
  });

  return tags.flatMap((tag) => {
    if (tag.seo?.canonicalUrl) return [];

    return [
      {
        url: `${siteUrl}/blog/${tag.slug}/`,
        lastModified: tag.updatedAt,
        changeFrequency: "monthly" as const,
        priority: 1,
      },
    ];
  });
}

/**
 * Reads published products once and derives both the product URLs and their
 * category listings, so a category is listed only when a product under it is
 * live and a product without a category cannot produce a broken URL.
 */
async function publishedProducts(siteShopUrl: string): Promise<{
  products: MetadataRoute.Sitemap;
  categories: MetadataRoute.Sitemap;
}> {
  const roots = await db.productRoot.findMany({
    where: {
      type: { in: [...SHOP_PRODUCT_TYPES] },
      liveVersion: { isNot: null },
    },
    select: {
      slug: true,
      liveVersion: {
        select: {
          createdAt: true,
          seo: { select: { canonicalUrl: true } },
          category: { select: { slug: true, updatedAt: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const products: MetadataRoute.Sitemap = [];
  const categories = new Map<string, Date>();

  for (const root of roots) {
    const version = root.liveVersion;
    if (!version?.category || version.seo?.canonicalUrl) continue;

    products.push({
      url: `${siteShopUrl}/${version.category.slug}/${root.slug}/`,
      lastModified: version.createdAt,
      changeFrequency: "monthly",
      priority: 1,
    });
    categories.set(version.category.slug, version.category.updatedAt);
  }

  return {
    products,
    categories: [...categories].map(([slug, updatedAt]) => ({
      url: `${siteShopUrl}/${slug}/`,
      lastModified: updatedAt,
      changeFrequency: "monthly",
      priority: 1,
    })),
  };
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { siteUrl, siteShopUrl, homePageId } = await getSettings();

  if (!siteUrl) return [];

  const [posts, pages, blogCategories, blogTags, shop] = await Promise.all([
    publishedPosts(siteUrl),
    publishedPages(siteUrl, homePageId),
    publishedBlogCategories(siteUrl),
    publishedBlogTags(siteUrl),
    publishedProducts(siteShopUrl),
  ]);

  const entries: MetadataRoute.Sitemap = [
    {
      url: `${siteUrl}/`,
      lastModified: new Date(),
      changeFrequency: "yearly",
      priority: 1,
    },
    {
      url: `${siteUrl}/blog/`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.5,
    },
    {
      url: `${siteShopUrl}/`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.5,
    },
    ...pages,
    ...posts,
    ...blogCategories,
    ...blogTags,
    ...shop.products,
    ...shop.categories,
  ];

  // A Page can reuse a platform slug (the page editor allows `blog`), so the
  // final list is de-duplicated by URL rather than by source.
  const byUrl = new Map<string, MetadataRoute.Sitemap[number]>();
  for (const entry of entries) {
    if (!byUrl.has(entry.url)) byUrl.set(entry.url, entry);
  }

  return [...byUrl.values()];
}
