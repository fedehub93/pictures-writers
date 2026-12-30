import type { FormRootInstance } from "@/modules/forms/builder/types/core";

/**
 * The product fields the Action button block reasons about. The public
 * template render and the builder sample snapshot build the same serializable
 * bag server-side (no integration secrets): product identity, slug/url, type,
 * acquisition mode, linked form and hydrated content, title, cover, site name
 * for the download modal consent line, and the boolean checkout availability.
 */
export const PRODUCT_ACTION_TYPES = [
  "EBOOK",
  "SERVICE",
  "AFFILIATE",
  "WEBINAR",
] as const;

export type ProductActionType = (typeof PRODUCT_ACTION_TYPES)[number];

export const PRODUCT_ACTION_ACQUISITION_MODES = [
  "FREE",
  "PAID",
  "FORM",
  "AFFILIATE",
] as const;

export type ProductActionAcquisitionMode =
  (typeof PRODUCT_ACTION_ACQUISITION_MODES)[number];

export type ProductActionForm = {
  id: string;
  content: FormRootInstance | null;
  gtmEventName: string | null;
};

export type ProductActionCover = {
  url: string;
  altText: string | null;
};

export type ProductActionContext = {
  /** The product root identity used by checkout, download, and submission. */
  id: string;
  /** Alias of `id` matching the product-query vocabulary. */
  rootId: string;
  slug: string;
  /** The product's public address, with its trailing slash. */
  url: string;
  type: ProductActionType;
  acquisitionMode: ProductActionAcquisitionMode;
  form: ProductActionForm | null;
  title: string;
  cover: ProductActionCover | null;
  checkoutAvailable: boolean;
  /** Installation site name; feeds the download modal's consent fallback. */
  siteName: string | null;
};

export type ProductActionContextInput = {
  id: string;
  slug: string;
  categorySlug: string | null;
  type: ProductActionType;
  acquisitionMode: ProductActionAcquisitionMode;
  form: ProductActionForm | null;
  title: string;
  cover: ProductActionCover | null;
  checkoutAvailable: boolean;
  siteName: string | null;
};

export function createProductActionContext(
  input: ProductActionContextInput,
): ProductActionContext {
  const productPath = input.categorySlug
    ? `/shop/${input.categorySlug}/${input.slug}`
    : `/shop/${input.slug}`;

  return {
    id: input.id,
    rootId: input.id,
    slug: input.slug,
    url: `${productPath}/`,
    type: input.type,
    acquisitionMode: input.acquisitionMode,
    form: input.form,
    title: input.title,
    cover: input.cover,
    checkoutAvailable: input.checkoutAvailable,
    siteName: input.siteName,
  };
}

export type ProductActionBehavior = "checkout" | "download" | "submission";

export type ProductActionResolution =
  | { status: "available" }
  | { status: "unavailable"; reason: string }
  | { status: "inapplicable"; reason: string };

export type ProductActionCatalogEntry = {
  key: string;
  /** Author-facing name in the block's action picker. */
  label: string;
  description: string;
  /** Public button text when the author clears the label field. */
  defaultLabel: string;
  behavior: ProductActionBehavior;
  resolve: (context: ProductActionContext) => ProductActionResolution;
};

const available = { status: "available" } as const;

function inapplicable(reason: string): ProductActionResolution {
  return { status: "inapplicable", reason };
}

function unavailable(reason: string): ProductActionResolution {
  return { status: "unavailable", reason };
}

/**
 * The code-registered Action button catalog. Adding a product action means
 * adding an entry here (and, for a new behaviour, its handler in the block UI);
 * it never grows a new block or touches the normal Button.
 */
export const PRODUCT_ACTION_CATALOG = [
  {
    key: "product.checkout",
    label: "Checkout",
    description:
      "Create a Stripe hosted checkout session for a paid product and redirect to payment.",
    defaultLabel: "Acquista",
    behavior: "checkout",
    resolve: (context) => {
      if (context.acquisitionMode !== "PAID") {
        return inapplicable("Only paid products can be checked out.");
      }
      if (!context.checkoutAvailable) {
        return unavailable("Online checkout is not available.");
      }
      return available;
    },
  },
  {
    key: "product.download",
    label: "Download",
    description:
      "Open the gated ebook download modal for a form-mode ebook with a form.",
    defaultLabel: "Scarica gratis",
    behavior: "download",
    resolve: (context) => {
      if (context.type !== "EBOOK") {
        return inapplicable("Only ebooks can be downloaded.");
      }
      if (context.acquisitionMode !== "FORM") {
        return inapplicable("Only form-mode ebooks can be downloaded.");
      }
      if (!context.form) {
        return inapplicable("This ebook has no linked download form.");
      }
      return available;
    },
  },
  {
    key: "product.submission",
    label: "Submission",
    description:
      "Navigate to the product's submission sub-route for a form-mode webinar or service.",
    defaultLabel: "Vai alla submission",
    behavior: "submission",
    resolve: (context) => {
      if (context.acquisitionMode !== "FORM") {
        return inapplicable("Only form-mode products have a submission form.");
      }
      if (context.type !== "WEBINAR" && context.type !== "SERVICE") {
        return inapplicable("Only webinars and services have a submission form.");
      }
      return available;
    },
  },
] as const satisfies readonly ProductActionCatalogEntry[];

export type ProductActionKey = (typeof PRODUCT_ACTION_CATALOG)[number]["key"];

export const PRODUCT_ACTION_KEYS: readonly ProductActionKey[] =
  PRODUCT_ACTION_CATALOG.map((entry) => entry.key);

export const DEFAULT_PRODUCT_ACTION_KEY: ProductActionKey = "product.checkout";

export function getProductActionEntry(
  key: unknown,
): ProductActionCatalogEntry | null {
  if (typeof key !== "string") return null;

  const entry = PRODUCT_ACTION_CATALOG.find((candidate) => candidate.key === key);
  return entry ? (entry as ProductActionCatalogEntry) : null;
}

export function resolveProductAction(
  key: unknown,
  context: ProductActionContext | null,
): ProductActionResolution {
  if (!context) return inapplicable("No product context is available.");

  const entry = getProductActionEntry(key);
  if (!entry) return inapplicable("Unknown action.");

  return entry.resolve(context);
}
