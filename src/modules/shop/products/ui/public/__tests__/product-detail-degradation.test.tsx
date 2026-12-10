import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("@/data/settings", () => ({
  getSettings: vi.fn(async () => ({
    siteUrl: "https://shop.test",
    siteShopUrl: "https://shop.test/shop",
    siteName: "Pictures Writers",
  })),
}));

// The public read folds absent, disabled and incomplete rows into `null`.
// Those three states are asserted directly in the public-config suite; here
// the product page only has to keep rendering when the read returns nothing.
vi.mock("@/modules/integrations/lib/public-config", () => ({
  resolveIntegrationPublicConfig: vi.fn(async () => null),
}));

import { ProductAcquisitionMode } from "@/generated/prisma";
import type { GetPublishedProductBySlug } from "@/modules/shop/products/server/queries";

import { ProductDetailView } from "../product-detail-view";

const product = {
  id: "product-root-1",
  rootId: "product-root-1",
  slug: "webinar-test",
  title: "Webinar di prova",
  tiptapDescription: null,
  imageCover: null,
  gallery: [],
  metadata: {
    type: "WEBINAR",
    seats: 20,
    platform: "Zoom",
    isOpen: true,
    lessons: [
      { date: "2026-12-10", startTime: "10:00", endTime: "11:00" },
    ],
  },
  price: 29.9,
  discountedPrice: 29.9,
  acquisitionMode: ProductAcquisitionMode.PAID,
  category: { title: "Categoria", description: null, slug: "categoria" },
  seo: null,
  user: null,
  formId: null,
  form: null,
  faqs: [],
  reviews: [],
  aggregateRating: undefined,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-01-01T00:00:00.000Z"),
} as unknown as NonNullable<GetPublishedProductBySlug>;

describe("product page when Stripe is unavailable", () => {
  it("renders the page and the explanation instead of the buy action", async () => {
    const html = renderToStaticMarkup(await ProductDetailView({ product }));

    expect(html).toContain("Webinar di prova");
    expect(html).toContain("online non è al momento disponibile");
    expect(html).not.toContain("Acquista ora");
  });
});
