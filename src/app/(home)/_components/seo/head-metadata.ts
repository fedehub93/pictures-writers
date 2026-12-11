import { Metadata } from "next";

import { getSettings } from "@/data/settings";
import { absoluteMediaUrl } from "@/modules/media/server/media-url";
import { openGraphLocale } from "@/shared/lib/site-identity";

export async function getHeadMetadata(): Promise<Metadata | null> {
  const { seo, siteUrl, siteName, logoUrl, locale } = await getSettings();

  if (!seo) {
    return null;
  }

  const imageUrl = logoUrl ? absoluteMediaUrl(logoUrl, siteUrl) : undefined;

  return {
    title: seo.title,
    robots: {
      index: !seo.noIndex,
      follow: !seo.noFollow,
      googleBot: {
        index: !seo.noIndex,
        follow: !seo.noFollow,
      },
    },
    description: seo.description,
    openGraph: {
      url: `${siteUrl}/`,
      type: "website",
      siteName: siteName ?? seo.title,
      locale: openGraphLocale(locale),
      ...(imageUrl ? { images: [{ url: imageUrl }] } : {}),
    },
    twitter: {
      card: imageUrl ? "summary_large_image" : "summary",
      ...(imageUrl ? { images: [imageUrl] } : {}),
    },
  };
}
