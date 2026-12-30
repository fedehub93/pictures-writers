import { randomUUID } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderToReadableStream } from "react-dom/server";

const stripe = vi.hoisted(() => ({ configured: false }));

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

vi.mock("@/modules/integrations/lib/public-config", () => ({
  resolveIntegrationPublicConfig: vi.fn(async () =>
    stripe.configured ? { publishableKey: "pk_test_public" } : null,
  ),
}));

import {
  ContentStatus,
  ProductAcquisitionMode,
  ProductType,
  TemplateAssignmentScope,
  TemplatePageType,
} from "@/generated/prisma";
import { db } from "@/shared/lib/db";
import type { ProductMetadata } from "@/modules/shop/products/types";

import ProductPage from "@/app/(home)/(routes)/shop/[categorySlug]/[productSlug]/page";

const created = {
  templateRoots: [] as string[],
  productRoots: [] as string[],
  productCategories: [] as string[],
  forms: [] as string[],
  media: [] as string[],
};

function unique(prefix: string) {
  return `${prefix}-${randomUUID().slice(0, 8)}`;
}

function productMetadata(type: ProductType): ProductMetadata {
  switch (type) {
    case ProductType.EBOOK:
      return {
        type: "EBOOK",
        edition: "First",
        publishedAt: null,
        author: null,
        formats: [],
      };
    case ProductType.SERVICE:
      return {
        type: "SERVICE",
        serviceType: "Analysis",
        competitorPrice: 99,
        target: "Target",
        attachamentUrl: "",
        features: [],
      };
    case ProductType.WEBINAR:
      return {
        type: "WEBINAR",
        seats: 20,
        platform: "Zoom",
        isOpen: true,
        lessons: [],
      };
    case ProductType.AFFILIATE:
      return { type: "AFFILIATE", url: "https://affiliate.example" };
  }
}

async function createProduct({
  title,
  type = ProductType.WEBINAR,
  acquisitionMode = ProductAcquisitionMode.PAID,
  withForm = false,
  withCover = false,
}: {
  title: string;
  type?: ProductType;
  acquisitionMode?: ProductAcquisitionMode;
  withForm?: boolean;
  withCover?: boolean;
}) {
  const category = await db.productCategory.create({
    data: { title: `Shop ${unique("cat")}`, slug: unique("shop") },
  });
  created.productCategories.push(category.id);

  const root = await db.productRoot.create({
    data: {
      slug: unique("product"),
      type,
      firstPublishedAt: new Date("2025-01-01T00:00:00Z"),
    },
  });
  created.productRoots.push(root.id);

  const form = withForm
    ? await db.form.create({
        data: {
          name: `Download form ${unique("form")}`,
          content: {
            id: "root",
            isContainer: true,
            type: "Root",
            properties: {
              submission: {
                onSuccess: { type: "toast", successMessage: "Grazie!" },
              },
            },
            children: [
              {
                id: "form-marker-field",
                isContainer: false,
                type: "TextField",
                properties: {
                  name: "marker",
                  label: "Marker",
                  helperText: "",
                  placeholder: "",
                  inputType: "text",
                  validation: {},
                },
              },
            ],
          } as never,
          gtmEventName: "form_gtm",
        },
      })
    : null;
  if (form) created.forms.push(form.id);

  const cover = withCover
    ? await db.media.create({
        data: {
          id: randomUUID(),
          name: `cover-${unique("media")}`,
          altText: "Product cover",
          storedFile: {
            create: {
              key: `default/${randomUUID()}/1/original`,
              driver: "local",
              contentType: "image/jpeg",
              size: 10,
            },
          },
        },
      })
    : null;
  if (cover) created.media.push(cover.id);

  const version = await db.productVersion.create({
    data: {
      rootId: root.id,
      title,
      version: 1,
      status: ContentStatus.PUBLISHED,
      categoryId: category.id,
      publishedAt: new Date("2025-01-01T00:00:00Z"),
      price: 49,
      acquisitionMode,
      metadata: productMetadata(type),
      ...(form ? { formId: form.id } : {}),
      ...(cover ? { imageCoverId: cover.id } : {}),
    },
  });

  await db.productRoot.update({
    where: { id: root.id },
    data: { currentVersionId: version.id, liveVersionId: version.id },
  });

  return {
    rootId: root.id,
    slug: root.slug,
    title,
    categorySlug: category.slug,
  };
}

async function createProductTemplate({
  action,
  label,
}: {
  action: string;
  label: string;
}) {
  const root = await db.templateRoot.create({
    data: {
      pageType: TemplatePageType.PRODUCT_DETAIL,
      name: `Template ${unique("name")}`,
    },
  });
  created.templateRoots.push(root.id);

  const version = await db.templateVersion.create({
    data: {
      rootId: root.id,
      version: 1,
      status: ContentStatus.PUBLISHED,
      publishedAt: new Date(),
      puckData: {
        root: {},
        content: [
          {
            type: "ActionButton",
            props: {
              id: "action",
              action,
              button: { variant: "primary", label },
            },
          },
        ],
      } as unknown as PrismaJson.PuckData,
    },
  });

  await db.templateRoot.update({
    where: { id: root.id },
    data: { currentVersionId: version.id, liveVersionId: version.id },
  });

  await db.templateAssignment.create({
    data: {
      pageType: TemplatePageType.PRODUCT_DETAIL,
      scope: TemplateAssignmentScope.TYPE_DEFAULT,
      templateRootId: root.id,
    },
  });
}

async function renderProduct(product: {
  categorySlug: string;
  slug: string;
}) {
  const stream = await renderToReadableStream(
    await ProductPage({
      params: Promise.resolve({
        categorySlug: product.categorySlug,
        productSlug: product.slug,
      }),
      searchParams: Promise.resolve({}),
    }),
  );

  return new Response(stream).text();
}

beforeEach(() => {
  stripe.configured = false;
  created.templateRoots.length = 0;
  created.productRoots.length = 0;
  created.productCategories.length = 0;
  created.forms.length = 0;
  created.media.length = 0;
});

afterEach(async () => {
  if (created.templateRoots.length > 0) {
    await db.templateRoot.deleteMany({
      where: { id: { in: created.templateRoots } },
    });
  }
  if (created.productRoots.length > 0) {
    await db.productRoot.deleteMany({
      where: { id: { in: created.productRoots } },
    });
  }
  if (created.forms.length > 0) {
    await db.form.deleteMany({ where: { id: { in: created.forms } } });
  }
  if (created.productCategories.length > 0) {
    await db.productCategory.deleteMany({
      where: { id: { in: created.productCategories } },
    });
  }
  if (created.media.length > 0) {
    await db.media.deleteMany({ where: { id: { in: created.media } } });
  }
});

describe("Product action button on templated product pages", () => {
  it("renders the checkout action as a button when Stripe is available", async () => {
    stripe.configured = true;
    const product = await createProduct({
      title: "Paid webinar",
      type: ProductType.WEBINAR,
      acquisitionMode: ProductAcquisitionMode.PAID,
    });
    await createProductTemplate({
      action: "product.checkout",
      label: "Acquista il webinar",
    });

    const html = await renderProduct(product);

    expect(html).toContain("<button");
    expect(html).toContain("Acquista il webinar");
    expect(html).not.toContain("online non è al momento disponibile");
  });

  it("degrades checkout to the legacy unavailable notice when Stripe is unavailable", async () => {
    const product = await createProduct({
      title: "Paid webinar",
      type: ProductType.WEBINAR,
      acquisitionMode: ProductAcquisitionMode.PAID,
    });
    await createProductTemplate({
      action: "product.checkout",
      label: "Acquista il webinar",
    });

    const html = await renderProduct(product);

    expect(html).toContain("online non è al momento disponibile");
    expect(html).not.toContain("Acquista il webinar");
    expect(html).not.toContain("<button");
  });

  it("renders the download action for a form-mode ebook with a form and omits it otherwise", async () => {
    const applicable = await createProduct({
      title: "Free ebook",
      type: ProductType.EBOOK,
      acquisitionMode: ProductAcquisitionMode.FORM,
      withForm: true,
      withCover: true,
    });
    await createProductTemplate({
      action: "product.download",
      label: "Scarica ebook",
    });

    const applicableHtml = await renderProduct(applicable);
    expect(applicableHtml).toContain("<button");
    expect(applicableHtml).toContain("Scarica ebook");
    expect(applicableHtml).not.toContain("Action button —");

    const missingForm = await createProduct({
      title: "Ebook without form",
      type: ProductType.EBOOK,
      acquisitionMode: ProductAcquisitionMode.FORM,
    });
    const missingFormHtml = await renderProduct(missingForm);
    expect(missingFormHtml).not.toContain("Scarica ebook");
    expect(missingFormHtml).not.toContain("Action button —");

    const paid = await createProduct({
      title: "Paid ebook",
      type: ProductType.EBOOK,
      acquisitionMode: ProductAcquisitionMode.PAID,
      withForm: true,
    });
    const paidHtml = await renderProduct(paid);
    expect(paidHtml).not.toContain("Scarica ebook");
  });

  it("navigates the submission action to the product's submission sub-route for a form-mode webinar or service", async () => {
    await createProductTemplate({
      action: "product.submission",
      label: "Vai alla submission",
    });

    for (const type of [ProductType.WEBINAR, ProductType.SERVICE] as const) {
      const product = await createProduct({
        title: `Form ${type}`,
        type,
        acquisitionMode: ProductAcquisitionMode.FORM,
      });

      const html = await renderProduct(product);

      expect(html).toContain(
        `href="/shop/${product.categorySlug}/${product.slug}/submission"`,
      );
      expect(html).toContain(">Vai alla submission</a>");

      // The same action is omitted for a paid product of the same type.
      const paid = await createProduct({
        title: `Paid ${type}`,
        type,
        acquisitionMode: ProductAcquisitionMode.PAID,
      });
      const paidHtml = await renderProduct(paid);
      expect(paidHtml).not.toContain("Vai alla submission");
      expect(paidHtml).not.toContain("Action button —");
    }
  });

  it("omits an inapplicable checkout action on a form-mode product", async () => {
    const product = await createProduct({
      title: "Form webinar",
      type: ProductType.WEBINAR,
      acquisitionMode: ProductAcquisitionMode.FORM,
    });
    await createProductTemplate({
      action: "product.checkout",
      label: "Acquista il webinar",
    });

    const html = await renderProduct(product);

    expect(html).not.toContain("Acquista il webinar");
    expect(html).not.toContain("<button");
    expect(html).not.toContain("online non è al momento disponibile");
    expect(html).not.toContain("Action button —");
  });

  it("resolves the product context server-side from the viewed product, not a template sample", async () => {
    const formProduct = await createProduct({
      title: "Viewed form product",
      type: ProductType.EBOOK,
      acquisitionMode: ProductAcquisitionMode.FORM,
      withForm: true,
    });
    const paidProduct = await createProduct({
      title: "Viewed paid product",
      type: ProductType.WEBINAR,
      acquisitionMode: ProductAcquisitionMode.PAID,
    });
    stripe.configured = true;
    await createProductTemplate({
      action: "product.checkout",
      label: "Compra il webinar",
    });

    const formHtml = await renderProduct(formProduct);
    const paidHtml = await renderProduct(paidProduct);

    expect(formHtml).not.toContain("Compra il webinar");
    expect(formHtml).not.toContain("Action button —");
    expect(paidHtml).toContain("Compra il webinar");
  });
});
