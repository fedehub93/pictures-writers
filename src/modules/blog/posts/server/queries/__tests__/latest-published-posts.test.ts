import { randomUUID } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { ContentStatus } from "@/generated/prisma";
import { db } from "@/shared/lib/db";

import { getLatestPublishedPosts } from "../get-latest-published-posts";

const rootIds: string[] = [];
const categoryIds: string[] = [];

type Category = Awaited<ReturnType<typeof createCategory>>;

let runCategory: Category;

async function createCategory(title: string) {
  const category = await db.category.create({
    data: { title: `${title} ${randomUUID()}`, slug: `cat-${randomUUID()}` },
  });
  categoryIds.push(category.id);
  return category;
}

async function createPost({
  title,
  firstPublishedAt,
  published = true,
  categoryIds: postCategoryIds,
}: {
  title: string;
  firstPublishedAt: Date;
  published?: boolean;
  categoryIds?: string[];
}) {
  const ids = postCategoryIds ?? [runCategory.id];
  const root = await db.postRoot.create({
    data: {
      slug: `post-${randomUUID()}`,
      firstPublishedAt: published ? firstPublishedAt : null,
    },
  });
  rootIds.push(root.id);

  const version = await db.postVersion.create({
    data: {
      rootId: root.id,
      version: 1,
      status: published ? ContentStatus.PUBLISHED : ContentStatus.DRAFT,
      title,
      description: `${title} description`,
      publishedAt: published ? firstPublishedAt : null,
      ...(ids.length
        ? {
            categories: {
              create: ids.map((categoryId, sort) => ({ categoryId, sort })),
            },
          }
        : {}),
    },
  });

  await db.postRoot.update({
    where: { id: root.id },
    data: {
      currentVersionId: version.id,
      ...(published ? { liveVersionId: version.id } : {}),
    },
  });

  return { rootId: root.id };
}

beforeEach(async () => {
  // Every fixture joins a category owned by this test, so the assertions do not
  // depend on other content the shared test database may hold.
  runCategory = await createCategory("Latest posts run");
});

afterEach(async () => {
  if (rootIds.length > 0) {
    await db.postRoot.deleteMany({ where: { id: { in: rootIds } } });
  }
  if (categoryIds.length > 0) {
    await db.category.deleteMany({ where: { id: { in: categoryIds } } });
  }
  rootIds.length = 0;
  categoryIds.length = 0;
});

describe("getLatestPublishedPosts", () => {
  it("returns live posts newest first and honours the limit", async () => {
    const oldest = await createPost({
      title: "Oldest fixture",
      firstPublishedAt: new Date("2025-01-01T00:00:00Z"),
    });
    const newest = await createPost({
      title: "Newest fixture",
      firstPublishedAt: new Date("2025-03-01T00:00:00Z"),
    });
    const middle = await createPost({
      title: "Middle fixture",
      firstPublishedAt: new Date("2025-02-01T00:00:00Z"),
    });

    const limited = await getLatestPublishedPosts({
      limit: 2,
      categorySlug: runCategory.slug,
    });

    expect(limited.map((post) => post.rootId)).toEqual([
      newest.rootId,
      middle.rootId,
    ]);
    expect(limited.map((post) => post.rootId)).not.toContain(oldest.rootId);
  });

  it("never returns a post with no live version", async () => {
    const live = await createPost({
      title: "Live fixture",
      firstPublishedAt: new Date("2025-02-01T00:00:00Z"),
    });
    await createPost({
      title: "Draft fixture",
      firstPublishedAt: new Date("2025-03-01T00:00:00Z"),
      published: false,
    });

    const posts = await getLatestPublishedPosts({
      limit: 12,
      categorySlug: runCategory.slug,
    });

    expect(posts.map((post) => post.rootId)).toEqual([live.rootId]);
  });

  it("filters by a single category slug", async () => {
    const matchingCategory = await createCategory("Matching category");

    const matching = await createPost({
      title: "Matching fixture",
      firstPublishedAt: new Date("2025-02-01T00:00:00Z"),
      categoryIds: [runCategory.id, matchingCategory.id],
    });
    await createPost({
      title: "Other category fixture",
      firstPublishedAt: new Date("2025-03-01T00:00:00Z"),
    });

    const posts = await getLatestPublishedPosts({
      limit: 12,
      categorySlug: matchingCategory.slug,
    });

    expect(posts.map((post) => post.rootId)).toEqual([matching.rootId]);
    expect(posts[0]?.categories.map((category) => category.title)).toContain(
      matchingCategory.title,
    );
  });

  it("keeps the builder snapshot wider than the block maximum", async () => {
    const matchingCategory = await createCategory("Older category");

    const older = await createPost({
      title: "Older filtered fixture",
      firstPublishedAt: new Date("2025-01-01T00:00:00Z"),
      categoryIds: [runCategory.id, matchingCategory.id],
    });

    for (let index = 0; index < 13; index += 1) {
      await createPost({
        title: `Recent fixture ${index}`,
        firstPublishedAt: new Date(
          `2025-02-${String(index + 1).padStart(2, "0")}T00:00:00Z`,
        ),
      });
    }

    const snapshot = await getLatestPublishedPosts({
      limit: 24,
      categorySlug: runCategory.slug,
    });

    expect(snapshot).toHaveLength(14);
    expect(snapshot.map((post) => post.rootId)).toContain(older.rootId);
  });

  it("returns an empty collection when nothing is published", async () => {
    await createPost({
      title: "Draft only",
      firstPublishedAt: new Date("2025-03-01T00:00:00Z"),
      published: false,
    });

    await expect(
      getLatestPublishedPosts({ limit: 3, categorySlug: runCategory.slug }),
    ).resolves.toEqual([]);
  });
});
