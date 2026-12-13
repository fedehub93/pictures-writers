import { Metadata } from "next";

import { db } from "@/lib/db";
import { getAuthorsString } from "@/modules/blog/posts/lib/authors";
import { getSettings } from "@/data/settings";
import {
  mediaAddressSelect,
  withMediaUrl,
} from "@/modules/media/lib/media-address";
import { absoluteMediaUrl } from "@/modules/media/server/media-url";
import { openGraphLocale } from "@/shared/lib/site-identity";

export async function getPageMetadataBySlug(
  slug: string,
): Promise<Metadata | null> {
  const { siteName, siteUrl, locale } = await getSettings();

  const root = await db.pageRoot.findUnique({
    where: { slug },
    select: {
      slug: true,
      firstPublishedAt: true,
      liveVersion: {
        select: {
          publishedAt: true,
          seo: {
            select: {
              title: true,
              description: true,
              canonicalUrl: true,
              noIndex: true,
              noFollow: true,
              ogTwitterTitle: true,
              ogTwitterDescription: true,
              ogTwitterUrl: true,
            },
          },
        },
      },
    },
  });

  const liveVersion = root?.liveVersion;

  if (!root || !liveVersion?.seo) {
    return null;
  }

  return {
    title: liveVersion.seo.title,
    description: liveVersion.seo.description,
    robots: {
      index: !liveVersion.seo.noIndex,
      follow: !liveVersion.seo.noFollow,
      googleBot: {
        index: !liveVersion.seo.noIndex,
        follow: !liveVersion.seo.noFollow,
      },
    },
    alternates: {
      canonical: liveVersion.seo.canonicalUrl
        ? liveVersion.seo.canonicalUrl
        : `${siteUrl}/${root.slug}/`,
    },
    openGraph: {
      title: liveVersion.seo.ogTwitterTitle || liveVersion.seo.title,
      description:
        liveVersion.seo.ogTwitterDescription || liveVersion.seo.description || "",
      url: liveVersion.seo.ogTwitterUrl || "",
      siteName: siteName!,
      locale: openGraphLocale(locale),
      type: "article",
      publishedTime: root.firstPublishedAt?.toISOString(),
      modifiedTime: liveVersion.publishedAt?.toISOString(),
    },
    twitter: {
      card: "summary_large_image",
      title: liveVersion.seo.ogTwitterTitle || liveVersion.seo.title,
      description:
        liveVersion.seo.ogTwitterDescription || liveVersion.seo.description || "",
    },
  };
}

export async function getPostMetadataBySlug(
  slug: string,
): Promise<Metadata | null> {
  const { siteName, siteUrl, locale } = await getSettings();

  const root = await db.postRoot.findUnique({
    where: { slug },
    select: {
      slug: true,
      firstPublishedAt: true,
      liveVersion: {
        select: {
          publishedAt: true,
          seo: {
            select: {
              title: true,
              description: true,
              canonicalUrl: true,
              noIndex: true,
              noFollow: true,
              ogTwitterTitle: true,
              ogTwitterDescription: true,
              ogTwitterUrl: true,
            },
          },
          imageCover: { select: { ...mediaAddressSelect, altText: true } },
          authors: {
            select: {
              user: {
                select: {
                  firstName: true,
                  lastName: true,
                },
              },
            },
          },
        },
      },
    },
  });

  const version = root?.liveVersion;

  if (!root || !version || !version.seo) {
    return null;
  }

  const authorsString = getAuthorsString(version.authors.map((v) => v.user));
  const coverImage = version.imageCover
    ? withMediaUrl(version.imageCover)
    : null;
  // Stored Media addresses are relative; a social crawler needs one that
  // answers on its own.
  const coverImageUrl = coverImage
    ? absoluteMediaUrl(coverImage.url, siteUrl)
    : null;

  return {
    title: version.seo.title,
    description: version.seo.description,
    robots: {
      index: !version.seo.noIndex,
      follow: !version.seo.noFollow,
      googleBot: {
        index: !version.seo.noIndex,
        follow: !version.seo.noFollow,
      },
    },
    alternates: {
      canonical: version.seo.canonicalUrl
        ? version.seo.canonicalUrl
        : `${siteUrl}/${root.slug}/`,
    },
    openGraph: {
      title: version.seo.ogTwitterTitle || version.seo.title,
      description:
        version.seo.ogTwitterDescription || version.seo.description || "",
      url: version.seo.ogTwitterUrl || "",
      siteName: siteName!,
      images: coverImageUrl
        ? [
            {
              url: coverImageUrl,
              alt: version.imageCover?.altText || "",
            },
          ]
        : [],
      locale: openGraphLocale(locale),
      type: "article",
      authors: [authorsString],
      publishedTime: root.firstPublishedAt?.toISOString(),
      modifiedTime: version.publishedAt?.toISOString(),
    },
    twitter: {
      card: "summary_large_image",
      title: version.seo.ogTwitterTitle || version.seo.title,
      description:
        version.seo.ogTwitterDescription || version.seo.description || "",
      images: coverImageUrl ? [coverImageUrl] : [],
      creator: authorsString,
    },
  };
}

export async function getCategoryMetadataBySlug(
  slug: string,
): Promise<Metadata | null> {
  const { siteName, siteUrl, locale } = await getSettings();

  const category = await db.category.findUnique({
    where: { slug },
    include: {
      seo: true,
    },
  });

  if (!category || !category.seo) {
    return null;
  }

  return {
    title: category.seo.title,
    description: category.seo.description,
    robots: {
      index: !category.seo.noIndex,
      follow: !category.seo.noFollow,
      googleBot: {
        index: !category.seo.noIndex,
        follow: !category.seo.noFollow,
      },
    },
    alternates: {
      canonical: category.seo.canonicalUrl
        ? category.seo.canonicalUrl
        : `${siteUrl}/blog/${category.slug}/`,
    },
    openGraph: {
      title: category.seo.ogTwitterTitle || category.seo.title,
      description:
        category.seo.ogTwitterDescription || category.seo.description || "",
      url: category.seo.ogTwitterUrl || "",
      siteName: siteName!,
      locale: openGraphLocale(locale),
      type: "article",
      modifiedTime: category.updatedAt.toISOString(),
    },
    twitter: {
      card: "summary_large_image",
      title: category.seo.ogTwitterTitle || category.seo.title,
      description:
        category.seo.ogTwitterDescription || category.seo.description || "",
    },
  };
}

export async function getTagMetdataBySlug(
  slug: string,
): Promise<Metadata | null> {
  const { siteName, siteUrl, locale } = await getSettings();

  const tag = await db.tag.findUnique({
    where: { slug },
    include: {
      seo: true,
    },
  });

  if (!tag || !tag.seo) {
    return null;
  }

  return {
    title: tag.seo.title,
    description: tag.seo.description,
    robots: {
      index: !tag.seo.noIndex,
      follow: !tag.seo.noFollow,
      googleBot: {
        index: !tag.seo.noIndex,
        follow: !tag.seo.noFollow,
      },
    },
    alternates: {
      canonical: tag.seo.canonicalUrl
        ? tag.seo.canonicalUrl
        : `${siteUrl}/blog/${tag.slug}/`,
    },
    openGraph: {
      title: tag.seo.ogTwitterTitle || tag.seo.title,
      description: tag.seo.ogTwitterDescription || tag.seo.description || "",
      url: tag.seo.ogTwitterUrl || "",
      siteName: siteName!,
      locale: openGraphLocale(locale),
      type: "article",
      modifiedTime: tag.updatedAt.toISOString(),
    },
    twitter: {
      card: "summary_large_image",
      title: tag.seo.ogTwitterTitle || tag.seo.title,
      description: tag.seo.ogTwitterDescription || tag.seo.description || "",
    },
  };
}
