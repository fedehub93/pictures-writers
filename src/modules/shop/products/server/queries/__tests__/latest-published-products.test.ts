import { randomUUID } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  ContentStatus,
  ProductAcquisitionMode,
  ProductType,
} from "@/generated/prisma";
import { db } from "@/shared/lib/db";

import { getLatestPublishedProducts } from "../get-latest-published-products";

const rootIds: string[] = [];
const categoryIds: string[] = [];

type Category = Awaited<ReturnType<typeof createCategory>>;

let runCategory: Category;

async function createCategory(title: string) {
  const category = await db.productCategory.create({
    data: {
      title: `${title} ${randomUUID()}`,
      slug: `shop-${randomUUID()}`,
    },
  });
  categoryIds.push(category.id);
  return category;
}

async function createProduct({
  title,
  firstPublishedAt,
  published = true,
  categoryId = runCategory.id,
  type = ProductType.EBOOK,
}: {
  title: string;
  firstPublishedAt: Date;
  published?: boolean;
  categoryId?: string | null;
  type?: ProductType;
}) {
  const root = await db.productRoot.create({
    data: {
      slug: `product-${randomUUID()}`,
      type,
      firstPublishedAt: published ? firstPublishedAt : null,
    },
  });
  rootIds.push(root.id);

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
      metadata: {
        type: "EBOOK",
        edition: "Edition",
        publishedAt: null,
        author: null,
        formats: [],
      },
    },
  });

  await db.productRoot.update({
    where: { id: root.id },
    data: {
      currentVersionId: version.id,
      ...(published ? { liveVersionId: version.id } : {}),
    },
  });

  return { rootId: root.id, versionId: version.id };
}

beforeEach(async () => {
  // Every fixture joins a category owned by this test, so the assertions do not
  // depend on other content the shared test database may hold.
  runCategory = await createCategory("Latest products run");
});

afterEach(async () => {
  if (rootIds.length > 0) {
    await db.productRoot.deleteMany({ where: { id: { in: rootIds } } });
  }
  if (categoryIds.length > 0) {
    await db.productCategory.deleteMany({
      where: { id: { in: categoryIds } },
    });
  }
  rootIds.length = 0;
  categoryIds.length = 0;
});

describe("getLatestPublishedProducts", () => {
  it("returns live products newest first and honours the limit", async () => {
    const oldest = await createProduct({
      title: "Oldest product",
      firstPublishedAt: new Date("2025-01-01T00:00:00Z"),
    });
    const newest = await createProduct({
      title: "Newest product",
      firstPublishedAt: new Date("2025-03-01T00:00:00Z"),
    });
    const middle = await createProduct({
      title: "Middle product",
      firstPublishedAt: new Date("2025-02-01T00:00:00Z"),
    });

    const limited = await getLatestPublishedProducts({
      limit: 2,
      categorySlug: runCategory.slug,
    });

    expect(limited.map((product) => product.rootId)).toEqual([
      newest.rootId,
      middle.rootId,
    ]);
    expect(limited.map((product) => product.rootId)).not.toContain(
      oldest.rootId,
    );
  });

  it("never returns a product with no live version, no category, or an affiliate type", async () => {
    const live = await createProduct({
      title: "Live product",
      firstPublishedAt: new Date("2025-02-01T00:00:00Z"),
    });
    await createProduct({
      title: "Draft product",
      firstPublishedAt: new Date("2025-03-01T00:00:00Z"),
      published: false,
    });
    await createProduct({
      title: "Categoryless product",
      firstPublishedAt: new Date("2025-04-01T00:00:00Z"),
      categoryId: null,
    });
    await createProduct({
      title: "Affiliate product",
      firstPublishedAt: new Date("2025-05-01T00:00:00Z"),
      type: ProductType.AFFILIATE,
    });

    const products = await getLatestPublishedProducts({
      limit: 12,
      categorySlug: runCategory.slug,
    });

    expect(products.map((product) => product.rootId)).toEqual([live.rootId]);
  });

  it("filters by a single category slug", async () => {
    const otherCategory = await createCategory("Other shop");
    const matching = await createProduct({
      title: "Matching product",
      firstPublishedAt: new Date("2025-02-01T00:00:00Z"),
      categoryId: otherCategory.id,
    });
    await createProduct({
      title: "Run category product",
      firstPublishedAt: new Date("2025-03-01T00:00:00Z"),
    });

    const products = await getLatestPublishedProducts({
      limit: 12,
      categorySlug: otherCategory.slug,
    });

    expect(products.map((product) => product.rootId)).toEqual([
      matching.rootId,
    ]);
    expect(products[0]?.category?.slug).toBe(otherCategory.slug);
  });

  it("keeps the builder snapshot wider than the block maximum", async () => {
    const older = await createProduct({
      title: "Older filtered product",
      firstPublishedAt: new Date("2025-01-01T00:00:00Z"),
    });

    for (let index = 0; index < 13; index += 1) {
      await createProduct({
        title: `Recent product ${index}`,
        firstPublishedAt: new Date(
          `2025-02-${String(index + 1).padStart(2, "0")}T00:00:00Z`,
        ),
      });
    }

    const snapshot = await getLatestPublishedProducts({
      limit: 24,
      categorySlug: runCategory.slug,
    });

    expect(snapshot).toHaveLength(14);
    expect(snapshot.map((product) => product.rootId)).toContain(older.rootId);
  });

  it("returns an empty collection when nothing is published", async () => {
    await createProduct({
      title: "Draft only",
      firstPublishedAt: new Date("2025-03-01T00:00:00Z"),
      published: false,
    });

    await expect(
      getLatestPublishedProducts({ limit: 3, categorySlug: runCategory.slug }),
    ).resolves.toEqual([]);
  });
});
