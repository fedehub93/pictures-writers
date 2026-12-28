import { getSettings } from "@/data/settings";
import { absoluteMediaUrl } from "@/modules/media/server/media-url";
import { schemaLanguage } from "@/shared/lib/site-identity";
import { INTEGRATION_PROVIDER_STRIPE } from "@/modules/integrations/lib/constants";
import { resolveIntegrationPublicConfig } from "@/modules/integrations/lib/public-config";
import { withIntegrationResolutionCache } from "@/modules/integrations/lib/resolution-cache";

import { ProductJsonLd } from "./json-ld/product";
import { BreadcrumbListJsonLd } from "@/app/(home)/_components/seo/json-ld/breadcrumb-list";
import { FaqPageJsonLd } from "@/app/(home)/_components/seo/json-ld/faq-page";
import { EventJsonLd } from "./json-ld/event";
import { CourseJsonLd } from "./json-ld/course";
import { Breadcrumbs } from "@/app/(home)/_components/breadcrumbs";

import { TipTapRendererV2 } from "@/shared/components/tiptap-renderer";

import {
  isEbookMetadata,
  isServiceMetadata,
  isWebinarMetadata,
} from "../../types";
import type { GetPublishedProductBySlug } from "../../server/queries";

import { ProductGallery } from "./product-gallery";
import { EbookInfo } from "./ebook-info";
import { Webinar } from "./webinar";
import { Service } from "./service";

interface ProductDetailViewProps {
  product: NonNullable<GetPublishedProductBySlug>;
}

export const ProductDetailView = async ({ product }: ProductDetailViewProps) => {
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

  // Resolved once on the server and passed to both PAID call-to-action
  // surfaces. The public read is fail-open: absent, disabled or incomplete
  // Stripe renders the explanation instead of the buy action, and the product
  // page still renders.
  const stripeConfig = await withIntegrationResolutionCache(() =>
    resolveIntegrationPublicConfig(INTEGRATION_PROVIDER_STRIPE),
  );
  const checkoutAvailable = stripeConfig !== null;

  if (!product.category) {
    return null;
  }

  // JSON-LD is read without a browser, so a stored relative address is
  // composed against the Installation's canonical URL here.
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
    <section key={product.slug} className="bg-background py-8">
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
      <div className="mx-auto grid w-full max-w-6xl grid-cols-1 px-4 md:grid-cols-2 space-y-6 gap-x-12">
        <Breadcrumbs
          items={[
            { title: "Home", href: "/" },
            { title: "Shop", href: `/shop/` },
            {
              title: product.category.title,
              href: `/shop/${product.category.slug}/`,
            },
          ]}
        />
        {isEbookMetadata(product.metadata) && (
          <>
            <ProductGallery gallery={product.gallery} />
            <EbookInfo
              rootId={product.rootId!}
              slug={product.slug}
              formId={product.formId}
              formContent={product.form?.content ?? null}
              formGtmEventName={product.form?.gtmEventName ?? null}
              title={product.title}
              acquisitionMode={product.acquisitionMode}
              imageCoverUrl={product.imageCover?.url ?? ""}
              price={product.price}
              discountedPrice={product.discountedPrice}
              formats={product.metadata.formats}
              publishedAt={product.metadata.publishedAt}
              author={product.metadata.author}
              edition={product.metadata.edition}
              siteName={siteName}
            >
              {product.tiptapDescription && (
                <TipTapRendererV2 content={product.tiptapDescription} />
              )}
            </EbookInfo>
          </>
        )}
        {isWebinarMetadata(product.metadata) && (
          <Webinar
            id={product.id}
            title={product.title}
            tiptapDescription={product.tiptapDescription}
            image={product.imageCover}
            price={product.price}
            discountedPrice={product.discountedPrice}
            acquisitionMode={product.acquisitionMode}
            data={product.metadata}
            reviews={product.reviews}
            faqs={product.faqs}
            checkoutAvailable={checkoutAvailable}
          />
        )}
        {isServiceMetadata(product.metadata) && (
          <Service
            id={product.id}
            title={product.title}
            tiptapDescription={product.tiptapDescription}
            image={product.imageCover}
            price={product.price}
            discountedPrice={product.discountedPrice}
            acquisitionMode={product.acquisitionMode}
            data={product.metadata}
            faqs={product.faqs}
            checkoutAvailable={checkoutAvailable}
          />
        )}
      </div>
    </section>
  );
};
