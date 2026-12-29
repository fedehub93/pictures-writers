import "server-only";

import { getSettings } from "@/data/settings";
import { absoluteMediaUrl } from "@/modules/media/server/media-url";
import { isWebinarMetadata } from "@/modules/shop/products/types";
import { schemaLanguage } from "@/shared/lib/site-identity";
import { isJSONContent } from "@/type-guards";

import { BlogPostingJsonLd } from "@/app/(home)/_components/seo/json-ld/blog-posting";
import { BreadcrumbListJsonLd } from "@/app/(home)/_components/seo/json-ld/breadcrumb-list";
import { FaqPageJsonLd } from "@/app/(home)/_components/seo/json-ld/faq-page";
import { ItemListJsonLd } from "@/app/(home)/_components/seo/json-ld/item-list";

import type { GetPublishedPostBySlug } from "@/modules/blog/posts/server/queries";
import type { GetPublishedProductBySlug } from "@/modules/shop/products/server/queries";
import { CourseJsonLd } from "@/modules/shop/products/ui/public/json-ld/course";
import { EventJsonLd } from "@/modules/shop/products/ui/public/json-ld/event";
import { ProductJsonLd } from "@/modules/shop/products/ui/public/json-ld/product";

/**
 * Route-level structured data for templated pages. Each component composes
 * the existing JSON-LD leaf components with the same entity and Installation
 * settings the hard-coded fallback view reads, independently of the template
 * document. The legacy views stay untouched as the fallback.
 */
export const TemplatePostDetailJsonLd = async ({
  post,
}: {
  post: NonNullable<GetPublishedPostBySlug>;
}) => {
  const { siteUrl, siteName, logoUrl, locale, organizationName } =
    await getSettings();
  const publisherLogo = logoUrl ? absoluteMediaUrl(logoUrl, siteUrl) : null;

  let bodyImages: string[] = [];
  let bodyVideos: string[] = [];

  if (isJSONContent(post.tiptapBodyData)) {
    bodyImages =
      post.tiptapBodyData.content
        ?.filter((image) => image.type === "image" && image.attrs?.src !== "")
        .map((image) => image.attrs?.src || "") || [];

    bodyVideos =
      post.tiptapBodyData.content
        ?.filter((video) => video.type === "youtube" && video.attrs?.src !== "")
        .map((video) => video.attrs?.src || "") || [];
  }

  return (
    <>
      <BlogPostingJsonLd
        title={post.seo?.title}
        description={post.seo?.description || ""}
        imageCover={post.imageCover}
        images={bodyImages}
        videos={bodyVideos}
        authors={post.authors.map((a) => a.user)}
        datePublished={post.firstPublishedAt?.toISOString()}
        dateModified={post.publishedAt?.toISOString()}
        url={`${siteUrl}/${post.slug}`}
        siteUrl={siteUrl!}
        language={schemaLanguage(locale)}
        publisherName={organizationName ?? siteName ?? undefined}
        publisherLogo={publisherLogo}
      />
      <FaqPageJsonLd mainEntity={post.faqs} />
    </>
  );
};

export const TemplateProductDetailJsonLd = async ({
  product,
}: {
  product: NonNullable<GetPublishedProductBySlug>;
}) => {
  const {
    siteUrl,
    siteShopUrl,
    siteName,
    organizationName,
    defaultCountry,
    locale,
  } = await getSettings();
  const providerName = organizationName ?? siteName ?? "";
  const language = schemaLanguage(locale);

  if (!product.category) {
    return null;
  }

  const galleryImages = product.gallery.map((image) =>
    image.media.url ? absoluteMediaUrl(image.media.url, siteUrl) : "",
  );

  const coverImage = product.imageCover?.url
    ? absoluteMediaUrl(product.imageCover.url, siteUrl)
    : undefined;

  const url = `${siteShopUrl}/${product.category.slug}/${product.slug}/`;

  const webinarData = isWebinarMetadata(product.metadata)
    ? product.metadata
    : null;

  const offer = {
    priceCurrency: "EUR",
    price: product.price?.toString() ?? "0",
    url,
    availability: "https://schema.org/InStock" as const,
  };

  return (
    <>
      {webinarData && webinarData.lessons.length > 0 ? (
        <CourseJsonLd
          name={product.title}
          description={product.seo?.description || ""}
          url={url}
          image={coverImage}
          providerName={providerName}
          providerUrl={`${siteUrl}/`}
          inLanguage={language}
          courseMode="online"
          offers={offer}
          lessons={webinarData.lessons}
        />
      ) : (
        <ProductJsonLd
          title={product.seo?.title}
          description={product.seo?.description || ""}
          offers={{
            type: "Offer",
            priceCurrency: "EUR",
            price: product.price?.toString() ?? "",
            url: url,
            availability: "https://schema.org/InStock",
          }}
          images={galleryImages}
          aggregateRating={product.aggregateRating}
          reviews={product.reviews}
          authorName={`${product.user?.firstName} ${product.user?.lastName}`}
          datePublished={product.createdAt.toISOString()}
          dateModified={product.updatedAt.toISOString()}
          url={url}
          brandName={organizationName ?? siteName ?? undefined}
          country={defaultCountry}
        />
      )}
      {webinarData && webinarData.lessons.length > 0 && (
        <EventJsonLd
          name={product.title}
          description={product.seo?.description || ""}
          url={url}
          image={coverImage}
          organizerName={providerName}
          siteUrl={`${siteUrl}/`}
          inLanguage={language}
          seats={webinarData.seats}
          lessons={webinarData.lessons}
          offers={offer}
        />
      )}
      <BreadcrumbListJsonLd
        items={[
          { title: "Home", href: `${siteUrl}/` },
          { title: "Shop", href: `${siteShopUrl}/` },
          {
            title: product.category.slug,
            href: `${siteShopUrl}/${product.category.slug}/`,
          },
          { title: product.title, href: url },
        ]}
      />
      <FaqPageJsonLd mainEntity={product.faqs} />
    </>
  );
};

export const TemplateProductCategoryArchiveJsonLd = async ({
  category,
}: {
  category: { title: string; slug: string };
}) => {
  const { siteUrl, siteShopUrl } = await getSettings();

  return (
    <BreadcrumbListJsonLd
      items={[
        { title: "Home", href: `${siteUrl}/` },
        { title: "Shop", href: `${siteShopUrl}/` },
        {
          title: category.title,
          href: `${siteShopUrl}/${category.slug}/`,
        },
      ]}
    />
  );
};

export const TemplatePostCategoryArchiveJsonLd = async ({
  posts,
}: {
  posts: ReadonlyArray<{ title: string; slug: string }>;
}) => {
  const { siteUrl } = await getSettings();

  return (
    <ItemListJsonLd
      items={posts.map((post) => ({
        title: post.title,
        url: `${siteUrl}/${post.slug}/`,
      }))}
    />
  );
};
