import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";

import type Stripe from "stripe";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/modules/integrations/server/lib/stripe-client", () => ({
  getStripeClient: vi.fn(),
}));

import {
  ContentStatus,
  ProductAcquisitionMode,
  ProductType,
} from "@/generated/prisma";
import { db } from "@/shared/lib/db";
import { getSettings } from "@/data/settings";
import {
  IntegrationResolutionError,
  type IntegrationResolutionReason,
} from "@/modules/integrations/lib";
import { getStripeClient } from "@/modules/integrations/server/lib/stripe-client";

import { POST } from "./route";

const CANONICAL_URL = "https://shop.test";

const createSession = vi.fn();

let settingsId: string;
let originalSiteUrl: string | null;
const rootIds: string[] = [];
const categoryIds: string[] = [];

function checkoutRequest(productId?: string) {
  return new Request("http://localhost/api/checkout", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(productId === undefined ? {} : { productId }),
  });
}

async function setCanonicalUrl(siteUrl: string | null) {
  await db.settings.update({ where: { id: settingsId }, data: { siteUrl } });
}

async function createProduct(
  overrides: {
    acquisitionMode?: ProductAcquisitionMode;
    price?: number | null;
    live?: boolean;
    categorySlug?: string;
  } = {},
) {
  const category = overrides.categorySlug
    ? await db.productCategory.create({
        data: {
          title: `Category ${randomUUID()}`,
          slug: overrides.categorySlug,
        },
      })
    : null;

  if (category) {
    categoryIds.push(category.id);
  }

  const root = await db.productRoot.create({
    data: { slug: `checkout-${randomUUID()}`, type: ProductType.SERVICE },
  });
  rootIds.push(root.id);

  const version = await db.productVersion.create({
    data: {
      rootId: root.id,
      title: `Checkout product ${randomUUID()}`,
      version: 1,
      status: ContentStatus.PUBLISHED,
      acquisitionMode:
        overrides.acquisitionMode ?? ProductAcquisitionMode.PAID,
      price: overrides.price === undefined ? 29.9 : overrides.price,
      categoryId: category?.id ?? null,
    },
  });

  if (overrides.live !== false) {
    await db.productRoot.update({
      where: { id: root.id },
      data: { liveVersionId: version.id },
    });
  }

  return { root, version };
}

function stubReadyStripe() {
  vi.mocked(getStripeClient).mockResolvedValue({
    checkout: { sessions: { create: createSession } },
  } as unknown as Stripe);
}

beforeAll(async () => {
  const settings = await getSettings();
  settingsId = settings.id;
  originalSiteUrl = settings.siteUrl;
});

beforeEach(async () => {
  vi.clearAllMocks();
  rootIds.length = 0;
  categoryIds.length = 0;
  await setCanonicalUrl(CANONICAL_URL);
  createSession.mockResolvedValue({
    url: "https://checkout.stripe.com/c/pay/cs_test_123",
  });
  stubReadyStripe();
});

afterEach(async () => {
  vi.restoreAllMocks();
  if (rootIds.length > 0) {
    await db.productRoot.deleteMany({ where: { id: { in: rootIds } } });
  }
  if (categoryIds.length > 0) {
    await db.productCategory.deleteMany({ where: { id: { in: categoryIds } } });
  }
});

afterAll(async () => {
  await db.settings.update({
    where: { id: settingsId },
    data: { siteUrl: originalSiteUrl },
  });
});

describe("POST /api/checkout", () => {
  it("returns the hosted session URL with the canonical return URLs", async () => {
    const { root } = await createProduct({ categorySlug: "categoria" });

    const response = await POST(checkoutRequest(root.id));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({
      url: "https://checkout.stripe.com/c/pay/cs_test_123",
    });

    const productPath = `/shop/categoria/${root.slug}/`;

    expect(createSession).toHaveBeenCalledWith(
      expect.objectContaining({
        success_url: `${CANONICAL_URL}/shop/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${CANONICAL_URL}/shop/checkout/error?return=${encodeURIComponent(productPath)}`,
        metadata: { productId: root.id, productRootId: root.id },
      }),
    );
  });

  it("sends the bare cancel route when the product has no category", async () => {
    const { root } = await createProduct();

    await POST(checkoutRequest(root.id));

    expect(createSession).toHaveBeenCalledWith(
      expect.objectContaining({
        cancel_url: `${CANONICAL_URL}/shop/checkout/error`,
      }),
    );
  });

  it("charges the live version price in euro, unchanged in behaviour", async () => {
    const { root } = await createProduct({ price: 29.9 });

    await POST(checkoutRequest(root.id));

    expect(createSession).toHaveBeenCalledWith(
      expect.objectContaining({
        line_items: [
          {
            quantity: 1,
            price_data: expect.objectContaining({
              currency: "EUR",
              unit_amount: 2990,
            }),
          },
        ],
      }),
    );
  });

  it("accepts a product id that identifies a version", async () => {
    const { version } = await createProduct();

    const response = await POST(checkoutRequest(version.id));

    expect(response.status).toBe(200);
  });

  it("returns 400 for a missing product id", async () => {
    const response = await POST(checkoutRequest());

    expect(response.status).toBe(400);
    expect(getStripeClient).not.toHaveBeenCalled();
  });

  it("returns 400 for an unknown product", async () => {
    const response = await POST(checkoutRequest(randomUUID()));

    expect(response.status).toBe(400);
    expect(getStripeClient).not.toHaveBeenCalled();
  });

  it("returns 400 for a product with no live version", async () => {
    const { root } = await createProduct({ live: false });

    const response = await POST(checkoutRequest(root.id));

    expect(response.status).toBe(400);
    expect(getStripeClient).not.toHaveBeenCalled();
  });

  it("returns 400 for a form-based product", async () => {
    const { root } = await createProduct({
      acquisitionMode: ProductAcquisitionMode.FORM,
      price: 0,
    });

    const response = await POST(checkoutRequest(root.id));

    expect(response.status).toBe(400);
    expect(getStripeClient).not.toHaveBeenCalled();
  });

  it("returns 400 for a paid product without a positive price", async () => {
    const { root } = await createProduct({ price: 0 });

    const response = await POST(checkoutRequest(root.id));

    expect(response.status).toBe(400);
    expect(getStripeClient).not.toHaveBeenCalled();
  });

  it.each<IntegrationResolutionReason>(["not_configured", "disabled", "incomplete"])(
    "returns one generic 503 body when Stripe is %s",
    async (reason) => {
      vi.spyOn(console, "warn").mockImplementation(() => {});
      vi.mocked(getStripeClient).mockRejectedValue(
        new IntegrationResolutionError(`Stripe is ${reason}`, reason),
      );
      const { root } = await createProduct();

      const response = await POST(checkoutRequest(root.id));

      expect(response.status).toBe(503);
      await expect(response.text()).resolves.toBe("Checkout is not available");
      expect(createSession).not.toHaveBeenCalled();
      expect(console.warn).toHaveBeenCalledWith(expect.stringContaining(reason));
    },
  );

  it("returns 502 when Stripe fails to create the session", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    createSession.mockRejectedValue(new Error("stripe is down"));
    const { root } = await createProduct();

    const response = await POST(checkoutRequest(root.id));

    expect(response.status).toBe(502);
  });

  it("returns 502 when Stripe returns no hosted session URL", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    createSession.mockResolvedValue({ url: null });
    const { root } = await createProduct();

    const response = await POST(checkoutRequest(root.id));

    expect(response.status).toBe(502);
  });

  it("returns 500 when the canonical URL is not recorded", async () => {
    await setCanonicalUrl(null);
    const { root } = await createProduct();

    const response = await POST(checkoutRequest(root.id));

    expect(response.status).toBe(500);
    expect(getStripeClient).not.toHaveBeenCalled();
  });

  it("builds the session from the Integration accessor, not the environment", () => {
    const source = readFileSync(
      path.join(process.cwd(), "src/app/api/checkout/route.ts"),
      "utf8",
    );

    expect(source).not.toMatch(/process\.env/);
    expect(source).not.toContain("@/lib/stripe");
  });
});
