import { randomUUID } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { createProductRoot } from "@/modules/shop/products/lib/__tests__/root-fixtures";
import { db } from "@/shared/lib/db";

import { getPublishedReviews } from "../get-published-reviews";

const productIds: string[] = [];

async function createProduct() {
  const { root } = await createProductRoot();
  productIds.push(root.id);
  return root;
}

async function createReview({
  productId,
  comment,
  date,
  status = true,
}: {
  productId: string;
  comment: string;
  date: Date;
  status?: boolean;
}) {
  return db.reviews.create({
    data: {
      productId,
      reviewerName: `Reviewer ${randomUUID()}`,
      role: "Sceneggiatrice",
      rating: 5,
      comment,
      date,
      verifiedPurchase: true,
      status,
    },
  });
}

beforeEach(() => {
  productIds.length = 0;
});

afterEach(async () => {
  if (productIds.length > 0) {
    // Reviews cascade from the product root.
    await db.productRoot.deleteMany({ where: { id: { in: productIds } } });
  }
  productIds.length = 0;
});

describe("getPublishedReviews", () => {
  it("returns published reviews newest first and honours the limit", async () => {
    const product = await createProduct();
    const oldest = await createReview({
      productId: product.id,
      comment: "Oldest fixture",
      date: new Date("2099-01-01T00:00:00Z"),
    });
    const newest = await createReview({
      productId: product.id,
      comment: "Newest fixture",
      date: new Date("2099-03-01T00:00:00Z"),
    });
    const middle = await createReview({
      productId: product.id,
      comment: "Middle fixture",
      date: new Date("2099-02-01T00:00:00Z"),
    });

    const limited = await getPublishedReviews({ limit: 2 });

    expect(limited.map((review) => review.id)).toEqual([newest.id, middle.id]);
    expect(limited.map((review) => review.id)).not.toContain(oldest.id);
  });

  it("never returns an unpublished review", async () => {
    const product = await createProduct();
    const published = await createReview({
      productId: product.id,
      comment: "Published fixture",
      date: new Date("2099-02-01T00:00:00Z"),
    });
    const draft = await createReview({
      productId: product.id,
      comment: "Draft fixture",
      date: new Date("2099-03-01T00:00:00Z"),
      status: false,
    });

    const reviews = await getPublishedReviews({ limit: 12 });

    expect(reviews.map((review) => review.id)).toContain(published.id);
    expect(reviews.map((review) => review.id)).not.toContain(draft.id);
  });

  it("returns an empty collection when nothing is published", async () => {
    const product = await createProduct();
    await createReview({
      productId: product.id,
      comment: "Draft only fixture",
      date: new Date("2099-03-01T00:00:00Z"),
      status: false,
    });

    // The limit reaches no draft: status is what decides, not the row count.
    const reviews = await getPublishedReviews({ limit: 1 });

    expect(reviews).toHaveLength(0);
  });

  it("defaults to the four cards the legacy home rendered", async () => {
    const product = await createProduct();

    for (let index = 0; index < 5; index += 1) {
      await createReview({
        productId: product.id,
        comment: `Fixture ${index}`,
        date: new Date(`2099-04-0${index + 1}T00:00:00Z`),
      });
    }

    await expect(getPublishedReviews()).resolves.toHaveLength(4);
  });
});
