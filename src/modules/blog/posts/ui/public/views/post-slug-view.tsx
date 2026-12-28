import { notFound } from "next/navigation";

import { WidgetSection, WidgetType } from "@/generated/prisma";

import { db } from "@/shared/lib/db";

import { isJSONContent, isWidgetProductPopMetadata } from "@/type-guards";

import { getSettings } from "@/data/settings";
import { absoluteMediaUrl } from "@/modules/media/server/media-url";
import { schemaLanguage } from "@/shared/lib/site-identity";
import { getPublishedProductByRootId } from "@/modules/shop/products/server/queries/get-published-product-by-root-id";

import { WidgetProductPop } from "@/shared/components/widget/product-pop";

import { getPublishedPostBySlug } from "@/modules/blog/posts/server/queries";
import { PostTemplate } from "@/modules/blog/posts/ui/public/components/post-template";

import { BlogPostingJsonLd } from "@/app/(home)/_components/seo/json-ld/blog-posting";
import { FaqPageJsonLd } from "@/app/(home)/_components/seo/json-ld/faq-page";

interface PostSlugViewProps {
  slug: string;
}

export const PostSlugView = async ({ slug }: PostSlugViewProps) => {
  const {
    siteUrl,
    siteName,
    logoUrl,
    locale,
    organizationName,
  } = await getSettings();
  const publisherLogo = logoUrl ? absoluteMediaUrl(logoUrl, siteUrl) : null;

  const post = await getPublishedPostBySlug(slug);

  if (!post) {
    return notFound();
  }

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

  const widgetPopup = await db.widget.findFirst({
    where: {
      section: WidgetSection.MODAL_POPUP,
      isEnabled: true,
      type: { in: [WidgetType.PRODUCT_POP, WidgetType.NEWSLETTER_POP] },
    },
  });

  const isValidWidgetPopup =
    widgetPopup &&
    widgetPopup.metadata &&
    isWidgetProductPopMetadata(widgetPopup.metadata) &&
    widgetPopup.metadata.productRootId;

  let product = null;

  if (isValidWidgetPopup) {
    product = await getPublishedProductByRootId(
      widgetPopup.metadata.productRootId,
    );
  }

  return (
    <section key={post.slug} className="bg-background py-10">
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
      <PostTemplate post={post} />
      {isValidWidgetPopup && product && (
        <WidgetProductPop
          rootId={product.rootId!}
          title={product.title}
          slug={product.slug}
          formId={product.formId}
          imageCoverUrl={product.imageCover?.url ?? ""}
          label={widgetPopup.metadata.label}
          actionType={widgetPopup.metadata.actionType}
          autoOpenDelay={widgetPopup.metadata.autoOpenDelay}
          siteName={siteName}
        />
      )}
    </section>
  );
};
