import { ProductType } from "@/generated/prisma";

import { db } from "@/lib/db";
import { getSettings } from "@/data/settings";

/**
 * `llms.txt` and `llms-full.txt` describe the Installation they are served
 * from. Every string comes from the Installation's settings or its published
 * content: no product name, marketing copy or path is written here, so a fresh
 * Installation publishes nothing that belongs to another customer.
 */

const PRODUCT_TYPES = [
  ProductType.EBOOK,
  ProductType.WEBINAR,
  ProductType.SERVICE,
] as const;

const TYPE_LABEL: Record<ProductType, string> = {
  [ProductType.EBOOK]: "eBook",
  [ProductType.WEBINAR]: "Course",
  [ProductType.SERVICE]: "Service",
  [ProductType.AFFILIATE]: "Affiliate",
};

type PageEntry = { title: string; slug: string };

type PostEntry = {
  title: string;
  slug: string;
  description: string | null;
  publishedAt: Date | null;
};

type ProductEntry = {
  title: string;
  slug: string;
  type: ProductType;
  categorySlug: string;
  price: number | null;
  discountedPrice: number | null;
  isFree: boolean;
  faqs: { question: string; answer: string }[];
};

type LlmsSource = {
  name: string | null;
  description: string | null;
  siteUrl: string | null;
  siteShopUrl: string;
  contactEmail: string | null;
  pages: PageEntry[];
  posts: PostEntry[];
  products: ProductEntry[];
};

const formatDate = (date: Date) => date.toISOString().slice(0, 10);

const oneLine = (value: string) => value.replace(/\s+/g, " ").trim();

const linkLabel = (value: string) =>
  oneLine(value).replace(/[[\]]/g, (bracket) => `\\${bracket}`);

const link = (label: string, url: string) => `[${linkLabel(label)}](${url})`;

const priceLabel = (product: ProductEntry) => {
  if (product.isFree) return "free";
  if (
    product.discountedPrice != null &&
    product.price != null &&
    product.discountedPrice < product.price
  ) {
    return `€${product.discountedPrice} (list €${product.price})`;
  }
  return product.price != null ? `€${product.price}` : "price on request";
};

/**
 * Reads the Installation's identity and its published content once, so the two
 * files cannot disagree about what is live.
 */
async function loadSource(): Promise<LlmsSource> {
  const { siteUrl, siteShopUrl, siteName, seo, contactEmail } =
    await getSettings();

  const [postRoots, productRoots, pageRoots] = await Promise.all([
    db.postRoot.findMany({
      where: { liveVersion: { isNot: null } },
      select: {
        slug: true,
        liveVersion: {
          select: { title: true, description: true, publishedAt: true },
        },
      },
      orderBy: { firstPublishedAt: "desc" },
    }),
    db.productRoot.findMany({
      where: {
        type: { in: [...PRODUCT_TYPES] },
        liveVersion: { isNot: null },
      },
      select: {
        slug: true,
        type: true,
        liveVersion: {
          select: {
            title: true,
            price: true,
            discountedPrice: true,
            isFree: true,
            category: { select: { slug: true } },
            faqs: {
              select: { question: true, answer: true },
              orderBy: { sort: "asc" },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    db.pageRoot.findMany({
      where: { liveVersion: { isNot: null } },
      select: { slug: true, liveVersion: { select: { title: true } } },
    }),
  ]);

  const posts = postRoots.flatMap((root) =>
    root.liveVersion
      ? [
          {
            slug: root.slug,
            title: root.liveVersion.title,
            description: root.liveVersion.description,
            publishedAt: root.liveVersion.publishedAt,
          },
        ]
      : [],
  );

  const products = productRoots.flatMap((root) => {
    const version = root.liveVersion;
    if (!version?.category) return [];

    return [
      {
        slug: root.slug,
        type: root.type,
        title: version.title,
        categorySlug: version.category.slug,
        price: version.price,
        discountedPrice: version.discountedPrice,
        isFree: version.isFree,
        faqs: version.faqs,
      },
    ];
  });

  const pages = pageRoots
    .flatMap((root) =>
      root.liveVersion
        ? [{ slug: root.slug, title: root.liveVersion.title }]
        : [],
    )
    .sort((a, b) => a.title.localeCompare(b.title));

  return {
    name: siteName?.trim() || null,
    description: seo?.description?.trim() || null,
    siteUrl,
    siteShopUrl,
    contactEmail: contactEmail?.trim() || null,
    pages,
    posts,
    products,
  };
}

function preamble(source: LlmsSource, heading: string | null): string[] {
  const lines: string[] = [];
  if (heading) lines.push(`# ${heading}`);
  if (source.description) lines.push(`> ${source.description}`);
  return lines;
}

function siteSection(source: LlmsSource): string | null {
  if (!source.siteUrl) return null;

  return [
    "## Site",
    `- ${link("Home", `${source.siteUrl}/`)}`,
    `- ${link("Blog", `${source.siteUrl}/blog/`)}`,
    `- ${link("Shop", `${source.siteShopUrl}/`)}`,
  ].join("\n");
}

function pagesSection(source: LlmsSource): string | null {
  if (!source.siteUrl || source.pages.length === 0) return null;

  return [
    "## Pages",
    ...source.pages.map(
      (page) => `- ${link(page.title, `${source.siteUrl}/${page.slug}/`)}`,
    ),
  ].join("\n");
}

function postLine(siteUrl: string, post: PostEntry) {
  const updated = post.publishedAt
    ? ` — updated ${formatDate(post.publishedAt)}`
    : "";
  const summary = post.description ? `: ${oneLine(post.description)}` : "";

  return `- ${link(post.title, `${siteUrl}/${post.slug}/`)}${updated}${summary}`;
}

function blogSection(source: LlmsSource): string | null {
  const siteUrl = source.siteUrl;
  if (!siteUrl || source.posts.length === 0) return null;

  return [
    "## Blog",
    ...source.posts.map((post) => postLine(siteUrl, post)),
  ].join("\n");
}

function productLine(source: LlmsSource, product: ProductEntry) {
  const url = `${source.siteShopUrl}/${product.categorySlug}/${product.slug}/`;
  return `- ${link(product.title, url)} — ${TYPE_LABEL[product.type]}, ${priceLabel(product)}`;
}

function productsSection(source: LlmsSource): string | null {
  if (!source.siteUrl || source.products.length === 0) return null;

  return [
    "## Products",
    ...source.products.map((product) => productLine(source, product)),
  ].join("\n");
}

function faqSection(source: LlmsSource): string | null {
  const blocks = source.products
    .filter((product) => product.faqs.length > 0)
    .map(
      (product) =>
        `### ${product.title}\n\n${product.faqs
          .map((faq) => `**${faq.question}**\n\n${faq.answer}`)
          .join("\n\n")}`,
    );

  return blocks.length > 0
    ? ["## Frequently asked questions", ...blocks].join("\n\n")
    : null;
}

function contactSection(source: LlmsSource): string | null {
  if (!source.siteUrl) return null;

  const lines = source.contactEmail
    ? [`- Email: ${source.contactEmail}`, `- Website: ${source.siteUrl}`]
    : [`- Website: ${source.siteUrl}`];

  return ["## Contact", ...lines].join("\n");
}

function renderFile(parts: (string | null)[]): string {
  const content = parts
    .filter((part): part is string => Boolean(part))
    .join("\n\n");

  return content ? `${content}\n` : "";
}

export async function buildLlmsTxt() {
  const source = await loadSource();

  return renderFile([
    ...preamble(source, source.name),
    siteSection(source),
    pagesSection(source),
    productsSection(source),
    contactSection(source),
  ]);
}

export async function buildLlmsFullTxt() {
  const source = await loadSource();
  const heading = source.name ? `${source.name} — full content` : null;

  return renderFile([
    ...preamble(source, heading),
    pagesSection(source),
    blogSection(source),
    productsSection(source),
    faqSection(source),
    contactSection(source),
  ]);
}
