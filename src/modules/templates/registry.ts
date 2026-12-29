import {
  formatDynamicImage,
  formatDynamicUrl,
  defineDynamicSource,
  type AnyDynamicSourceDefinition,
  type DynamicSourceDefinition,
} from "@/shared/lib/dynamic-source-definitions";
import {
  formatAuthorNames,
  formatCommaList,
  formatFreeLabel,
  formatLocalizedDate,
  formatNumberValue,
  formatPriceValue,
  formatTextValue,
} from "@/shared/lib/dynamic-formatters";
import {
  getSettingsDynamicSourceDefinitions,
  SETTINGS_DYNAMIC_SOURCE_DEFINITIONS,
} from "@/shared/lib/dynamic-settings-sources";

export type {
  AnyDynamicSourceDefinition,
  DynamicSourceDefinition,
};
export {
  getSettingsDynamicSourceDefinitions,
  SETTINGS_DYNAMIC_SOURCE_DEFINITIONS,
};

/**
 * The formatters the registry fixes per source (ADR-0058): dates are
 * localized, prices formatted, never left to the block consuming the value.
 */
export const DYNAMIC_SOURCE_FORMATTERS = {
  localizedDate: formatLocalizedDate,
  price: formatPriceValue,
} as const;

/**
 * Page types supported by the data model. Kept in sync with the
 * `TemplatePageType` Prisma enum, which requires a migration to extend; the
 * contract test asserts the two never drift apart.
 */
export const TEMPLATE_PAGE_TYPES = [
  "POST_DETAIL",
  "PRODUCT_DETAIL",
  "POST_CATEGORY_ARCHIVE",
  "PRODUCT_CATEGORY_ARCHIVE",
] as const;

export type TemplatePageTypeValue = (typeof TEMPLATE_PAGE_TYPES)[number];

/** Product types the `product.metadata.*` source inventory registers. */
export const TEMPLATE_PRODUCT_TYPES = [
  "EBOOK",
  "SERVICE",
  "AFFILIATE",
  "WEBINAR",
] as const;

export type TemplateProductType = (typeof TEMPLATE_PRODUCT_TYPES)[number];

/**
 * The Prisma model the page type's entity lives in. Detail types read a
 * post/product root; archive types read the taxonomy term whose listing they
 * render. A future page type (a tag archive) adds one value here plus its own
 * nullable target column — the scope vocabulary does not change.
 */
export type TemplateEntityModel =
  | "PostRoot"
  | "ProductRoot"
  | "Category"
  | "ProductCategory";

/** How the page presents its entity: a `detail` page renders one entity, an
 * `archive` renders the listing of one term. */
export type TemplatePageContext = "detail" | "archive";

/**
 * The nullable target columns of `TemplateAssignment`. The page type and the
 * scope pick the meaningful one; a rule sets exactly one of them, and a
 * `TYPE_DEFAULT` rule sets none. The names mirror the Prisma columns.
 */
export type AssignmentTargetColumn =
  | "postCategoryId"
  | "productCategoryId"
  | "postRootId"
  | "productRootId";

/**
 * One scope a rule for the page type may carry, with the target column that
 * scope writes. `CATEGORY` rules target a taxonomy term containing a detail
 * page's entity; `ENTITY` rules target the page type's own entity, whatever
 * table it lives in — a post/product root for a detail, the category itself
 * for an archive. An archive therefore never admits `CATEGORY`: its entity is
 * the term, so the level would duplicate `ENTITY`.
 */
export type AdmittedAssignmentScope =
  | { scope: "TYPE_DEFAULT"; target: null }
  | { scope: "CATEGORY" | "ENTITY"; target: AssignmentTargetColumn };

/** One page type's declaration: everything the assignment engine, the Puck
 * configuration, the picker and the revalidation scopes read. */
export type TemplatePageTypeEntry = {
  entityModel: TemplateEntityModel;
  context: TemplatePageContext;
  /** The entity Dynamic sources this page type offers, each declaring its
   * formatter and escaper (ADR-0057/0059). Product metadata sources join the
   * product detail list per the product's own type. */
  sources: readonly AnyDynamicSourceDefinition[];
  /** Route patterns revalidated when a template of this type publishes,
   * unpublishes or is reassigned, in `revalidatePath` route-pattern form. */
  routePatterns: readonly string[];
  admittedScopes: readonly AdmittedAssignmentScope[];
};

/* -------------------------------------------------------------------------- */
/* Post detail source inventory                                               */
/* -------------------------------------------------------------------------- */

export const POST_DETAIL_DYNAMIC_SOURCES = {
  title: defineDynamicSource({
    key: "post.title",
    label: "Title",
    group: "Post",
    category: "text",
    formatter: formatTextValue,
  }),
  description: defineDynamicSource({
    key: "post.description",
    label: "Description",
    group: "Post",
    category: "text",
    formatter: formatTextValue,
  }),
  publishedAt: defineDynamicSource({
    key: "post.publishedAt",
    label: "Publication date",
    group: "Post",
    category: "text",
    formatter: formatLocalizedDate,
  }),
  authorNames: defineDynamicSource({
    key: "post.authorNames",
    label: "Authors",
    group: "Post",
    category: "text",
    formatter: (
      authors:
        | readonly {
            firstName: string | null;
            lastName: string | null;
          }[]
        | null
        | undefined,
    ) => formatAuthorNames(authors),
  }),
  categoryTitles: defineDynamicSource({
    key: "post.categoryTitles",
    label: "Categories",
    group: "Post",
    category: "text",
    formatter: (titles: readonly string[] | null | undefined) =>
      formatCommaList(titles),
  }),
  tagTitles: defineDynamicSource({
    key: "post.tagTitles",
    label: "Tags",
    group: "Post",
    category: "text",
    formatter: (titles: readonly string[] | null | undefined) =>
      formatCommaList(titles),
  }),
  cover: defineDynamicSource({
    key: "post.cover",
    label: "Cover image",
    group: "Post",
    category: "image",
    formatter: formatDynamicImage,
  }),
  url: defineDynamicSource({
    key: "post.url",
    label: "Post URL",
    group: "Post",
    category: "url",
    formatter: formatDynamicUrl,
  }),
} as const;

export const POST_DETAIL_SOURCE_DEFINITIONS: readonly AnyDynamicSourceDefinition[] =
  Object.values(POST_DETAIL_DYNAMIC_SOURCES);

/* -------------------------------------------------------------------------- */
/* Product detail source inventory                                            */
/* -------------------------------------------------------------------------- */

export const PRODUCT_DETAIL_DYNAMIC_SOURCES = {
  title: defineDynamicSource({
    key: "product.title",
    label: "Title",
    group: "Product",
    category: "text",
    formatter: formatTextValue,
  }),
  price: defineDynamicSource({
    key: "product.price",
    label: "Price",
    group: "Product",
    category: "text",
    formatter: formatPriceValue,
  }),
  discountedPrice: defineDynamicSource({
    key: "product.discountedPrice",
    label: "Discounted price",
    group: "Product",
    category: "text",
    formatter: formatPriceValue,
  }),
  isFree: defineDynamicSource({
    key: "product.isFree",
    label: "Free label",
    group: "Product",
    category: "text",
    formatter: formatFreeLabel,
  }),
  categoryTitle: defineDynamicSource({
    key: "product.categoryTitle",
    label: "Category",
    group: "Product",
    category: "text",
    formatter: formatTextValue,
  }),
  cover: defineDynamicSource({
    key: "product.cover",
    label: "Cover image",
    group: "Product",
    category: "image",
    formatter: formatDynamicImage,
  }),
  firstGalleryImage: defineDynamicSource({
    key: "product.firstGalleryImage",
    label: "First gallery image",
    group: "Product",
    category: "image",
    formatter: formatDynamicImage,
  }),
  url: defineDynamicSource({
    key: "product.url",
    label: "Product URL",
    group: "Product",
    category: "url",
    formatter: formatDynamicUrl,
  }),
  categoryUrl: defineDynamicSource({
    key: "product.categoryUrl",
    label: "Product category URL",
    group: "Product",
    category: "url",
    formatter: formatDynamicUrl,
  }),
} as const;

export const PRODUCT_DETAIL_SOURCE_DEFINITIONS: readonly AnyDynamicSourceDefinition[] =
  Object.values(PRODUCT_DETAIL_DYNAMIC_SOURCES);

type ProductMetadataSourceInput =
  | {
      type?: unknown;
      edition?: unknown;
      publishedAt?: unknown;
      author?: unknown;
      formats?: unknown;
      platform?: unknown;
      seats?: unknown;
      lessons?: unknown;
      isOpen?: unknown;
      serviceType?: unknown;
      target?: unknown;
      competitorPrice?: unknown;
      url?: unknown;
      features?: unknown;
    }
  | null
  | undefined;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Guard the metadata blob to the product's own discriminated type. */
function metadataRecord(
  metadata: ProductMetadataSourceInput,
  type: TemplateProductType,
): Record<string, unknown> | null {
  if (!isRecord(metadata) || metadata.type !== type) return null;
  return metadata;
}

function metadataTextDefinition(
  type: TemplateProductType,
  field: string,
  label: string,
  format: (record: Record<string, unknown>) => string | null,
): DynamicSourceDefinition<ProductMetadataSourceInput, string | null> {
  return defineDynamicSource({
    key: `product.metadata.${field}`,
    label,
    group: "Product",
    category: "text",
    formatter: (metadata: ProductMetadataSourceInput) => {
      const record = metadataRecord(metadata, type);
      return record ? format(record) : null;
    },
  });
}

function readString(
  record: Record<string, unknown>,
  field: string,
): string | null {
  return formatTextValue(
    typeof record[field] === "string" ? (record[field] as string) : null,
  );
}

function readStringList(
  record: Record<string, unknown>,
  field: string,
  pick: (item: Record<string, unknown>) => string | null,
): string | null {
  const list = record[field];
  if (!Array.isArray(list)) return null;

  return formatCommaList(
    list.map((item) => (isRecord(item) ? pick(item) : null)),
  );
}

const EBOOK_METADATA_SOURCES = {
  edition: metadataTextDefinition("EBOOK", "edition", "Edition", (record) =>
    readString(record, "edition"),
  ),
  author: metadataTextDefinition("EBOOK", "author", "Author", (record) => {
    const author = record.author;
    if (!isRecord(author)) return null;
    return formatAuthorNames([
      {
        firstName:
          typeof author.firstName === "string" ? author.firstName : null,
        lastName: typeof author.lastName === "string" ? author.lastName : null,
      },
    ]);
  }),
  publishedAt: metadataTextDefinition(
    "EBOOK",
    "publishedAt",
    "Publication date",
    (record) =>
      formatLocalizedDate(
        typeof record.publishedAt === "string" ||
          record.publishedAt instanceof Date
          ? record.publishedAt
          : null,
      ),
  ),
  formats: metadataTextDefinition("EBOOK", "formats", "Formats", (record) =>
    readStringList(record, "formats", (format) =>
      typeof format.type === "string" ? format.type.toUpperCase() : null,
    ),
  ),
} as const;

const WEBINAR_METADATA_SOURCES = {
  platform: metadataTextDefinition("WEBINAR", "platform", "Platform", (record) =>
    readString(record, "platform"),
  ),
  seats: metadataTextDefinition("WEBINAR", "seats", "Seats", (record) =>
    formatNumberValue(
      typeof record.seats === "number" ? record.seats : null,
    ),
  ),
  lessons: metadataTextDefinition("WEBINAR", "lessons", "Lessons", (record) =>
    readStringList(
      record,
      "lessons",
      (lesson) =>
        (typeof lesson.title === "string" && lesson.title) ||
        (typeof lesson.date === "string" ? lesson.date : null),
    ),
  ),
  isOpen: metadataTextDefinition("WEBINAR", "isOpen", "Enrolment", (record) =>
    typeof record.isOpen === "boolean"
      ? record.isOpen
        ? "Aperto"
        : "Chiuso"
      : null,
  ),
} as const;

const SERVICE_METADATA_SOURCES = {
  serviceType: metadataTextDefinition(
    "SERVICE",
    "serviceType",
    "Service type",
    (record) => readString(record, "serviceType"),
  ),
  target: metadataTextDefinition("SERVICE", "target", "Target", (record) =>
    readString(record, "target"),
  ),
  competitorPrice: metadataTextDefinition(
    "SERVICE",
    "competitorPrice",
    "Competitor price",
    (record) =>
      formatPriceValue(
        typeof record.competitorPrice === "number"
          ? record.competitorPrice
          : null,
      ),
  ),
  features: metadataTextDefinition("SERVICE", "features", "Features", (record) =>
    readStringList(record, "features", (feature) =>
      typeof feature.title === "string" ? feature.title : null,
    ),
  ),
} as const;

const AFFILIATE_METADATA_SOURCES = {
  url: metadataTextDefinition("AFFILIATE", "url", "Affiliate URL", (record) =>
    readString(record, "url"),
  ),
} as const;

/**
 * The typed metadata sources per product type: a product only offers the keys
 * its own metadata shape carries, and a value only resolves when the stored
 * blob is still of that same type.
 */
export const PRODUCT_METADATA_DYNAMIC_SOURCES = {
  EBOOK: Object.values(EBOOK_METADATA_SOURCES),
  WEBINAR: Object.values(WEBINAR_METADATA_SOURCES),
  SERVICE: Object.values(SERVICE_METADATA_SOURCES),
  AFFILIATE: Object.values(AFFILIATE_METADATA_SOURCES),
} as const satisfies Record<
  TemplateProductType,
  readonly AnyDynamicSourceDefinition[]
>;

/** The metadata sources registered for one product type. */
export function getProductMetadataDynamicSourceDefinitions(
  productType: TemplateProductType,
): readonly AnyDynamicSourceDefinition[] {
  return PRODUCT_METADATA_DYNAMIC_SOURCES[productType];
}

/* -------------------------------------------------------------------------- */
/* Archive source inventory                                                   */
/* -------------------------------------------------------------------------- */

export const CATEGORY_ARCHIVE_DYNAMIC_SOURCES = {
  title: defineDynamicSource({
    key: "category.title",
    label: "Title",
    group: "Category",
    category: "text",
    formatter: formatTextValue,
  }),
  description: defineDynamicSource({
    key: "category.description",
    label: "Description",
    group: "Category",
    category: "text",
    formatter: formatTextValue,
  }),
  url: defineDynamicSource({
    key: "category.url",
    label: "Category URL",
    group: "Category",
    category: "url",
    formatter: formatDynamicUrl,
  }),
} as const;

export const CATEGORY_ARCHIVE_SOURCE_DEFINITIONS: readonly AnyDynamicSourceDefinition[] =
  Object.values(CATEGORY_ARCHIVE_DYNAMIC_SOURCES);

/**
 * The code-defined registry of page types (ADR-0057). Page types are never
 * created at runtime: adding one is an enum value in `prisma/schema.prisma`,
 * an entry here, and at most one nullable target column — carried by the
 * migration the new page type needs anyway.
 */
export const TEMPLATE_PAGE_TYPE_REGISTRY: Record<
  TemplatePageTypeValue,
  TemplatePageTypeEntry
> = {
  POST_DETAIL: {
    entityModel: "PostRoot",
    context: "detail",
    sources: POST_DETAIL_SOURCE_DEFINITIONS,
    // The page-then-post catch-all is the route the post detail renders on.
    routePatterns: ["/(home)/(routes)/[...slug]"],
    admittedScopes: [
      { scope: "TYPE_DEFAULT", target: null },
      { scope: "CATEGORY", target: "postCategoryId" },
      { scope: "ENTITY", target: "postRootId" },
    ],
  },
  PRODUCT_DETAIL: {
    entityModel: "ProductRoot",
    context: "detail",
    sources: PRODUCT_DETAIL_SOURCE_DEFINITIONS,
    routePatterns: ["/(home)/(routes)/shop/[categorySlug]/[productSlug]"],
    admittedScopes: [
      { scope: "TYPE_DEFAULT", target: null },
      { scope: "CATEGORY", target: "productCategoryId" },
      { scope: "ENTITY", target: "productRootId" },
    ],
  },
  POST_CATEGORY_ARCHIVE: {
    entityModel: "Category",
    context: "archive",
    sources: CATEGORY_ARCHIVE_SOURCE_DEFINITIONS,
    // `/blog/<category-slug>/` is served by the blog slug route, which also
    // renders tag archives and pagination on the same route file.
    routePatterns: ["/(home)/(routes)/blog/[slug]"],
    admittedScopes: [
      { scope: "TYPE_DEFAULT", target: null },
      { scope: "ENTITY", target: "postCategoryId" },
    ],
  },
  PRODUCT_CATEGORY_ARCHIVE: {
    entityModel: "ProductCategory",
    context: "archive",
    sources: CATEGORY_ARCHIVE_SOURCE_DEFINITIONS,
    routePatterns: ["/(home)/(routes)/shop/[categorySlug]"],
    admittedScopes: [
      { scope: "TYPE_DEFAULT", target: null },
      { scope: "ENTITY", target: "productCategoryId" },
    ],
  },
};

/**
 * Every Dynamic source one template of this page type may use: the page type's
 * entity vocabulary (including the product's own metadata keys when known)
 * plus the settings sources available on every page.
 */
export function getDynamicSourceDefinitionsForPageType(
  pageType: TemplatePageTypeValue,
  options: {
    productType?: TemplateProductType;
    socials?: ReadonlyArray<{ key: string; url?: string | null }>;
  } = {},
): AnyDynamicSourceDefinition[] {
  const entry = TEMPLATE_PAGE_TYPE_REGISTRY[pageType];
  const definitions: AnyDynamicSourceDefinition[] = [...entry.sources];

  if (pageType === "PRODUCT_DETAIL" && options.productType) {
    definitions.push(
      ...getProductMetadataDynamicSourceDefinitions(options.productType),
    );
  }

  definitions.push(...getSettingsDynamicSourceDefinitions(options.socials));

  return definitions;
}

/** The two taxonomy target columns of `TemplateAssignment`. */
const CATEGORY_TARGET_COLUMNS: readonly AssignmentTargetColumn[] = [
  "postCategoryId",
  "productCategoryId",
];

/**
 * The scope and target column a page type's category overrides ride on:
 * `CATEGORY` for a detail type (the term containing its entity), `ENTITY` for
 * an archive (the term is the entity). Derived from the registry declaration
 * itself — the same pairing the database CHECK enforces — so the assignment
 * writer and the admin list can never invent a pairing the schema rejects.
 * Returns `null` for a page type that admits no category level.
 */
export function getCategoryAssignmentScope(
  pageType: TemplatePageTypeValue,
): { scope: "CATEGORY" | "ENTITY"; target: AssignmentTargetColumn } | null {
  for (const admitted of TEMPLATE_PAGE_TYPE_REGISTRY[pageType].admittedScopes) {
    if (
      admitted.target !== null &&
      CATEGORY_TARGET_COLUMNS.includes(admitted.target)
    ) {
      return admitted;
    }
  }

  return null;
}
