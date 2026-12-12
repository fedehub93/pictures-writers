import type { Metadata } from "next";

import { db } from "@/lib/db";
import { getSettings } from "@/data/settings";

import { getHeadMetadata } from "./head-metadata";

/**
 * A stored SEO string only overrides the Installation metadata when it carries
 * content: a blank title or description is the editor saving an empty field,
 * which reads as absent (ADR-0052).
 */
function present(value: string | null | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

/**
 * Metadata for `/`.
 *
 * The live Home's SEO overrides the Installation-level head metadata field by
 * field, and the canonical is always the Home URL: the Page's internal slug
 * must never compete with the front page (ADR-0052). A missing Home, or one
 * without a live version, keeps the Installation metadata as the fallback.
 */
export async function getHomeMetadata(): Promise<Metadata | null> {
  const [{ homePageId, siteUrl }, head] = await Promise.all([
    getSettings(),
    getHeadMetadata(),
  ]);

  const canonical = `${siteUrl ?? ""}/`;

  const root = homePageId
    ? await db.pageRoot.findUnique({
        where: { id: homePageId },
        select: {
          liveVersion: {
            select: {
              seo: {
                select: {
                  title: true,
                  description: true,
                  noIndex: true,
                  noFollow: true,
                  ogTwitterTitle: true,
                  ogTwitterDescription: true,
                },
              },
            },
          },
        },
      })
    : null;

  const liveVersion = root?.liveVersion;

  if (!root || !liveVersion) {
    return head ? { ...head, alternates: { canonical } } : null;
  }

  const seo = liveVersion.seo;

  const headTitle = typeof head?.title === "string" ? head.title : undefined;
  const headDescription =
    typeof head?.description === "string" ? head.description : undefined;

  const title = present(seo?.title) ?? headTitle;
  const description = present(seo?.description) ?? headDescription;
  const ogTitle = present(seo?.ogTwitterTitle) ?? title;
  const ogDescription = present(seo?.ogTwitterDescription) ?? description;

  return {
    ...head,
    title,
    description,
    robots: seo
      ? {
          index: !seo.noIndex,
          follow: !seo.noFollow,
          googleBot: {
            index: !seo.noIndex,
            follow: !seo.noFollow,
          },
        }
      : head?.robots,
    alternates: { canonical },
    openGraph: {
      ...head?.openGraph,
      ...(ogTitle ? { title: ogTitle } : {}),
      ...(ogDescription ? { description: ogDescription } : {}),
      // The Home only ever lives at `/`: a cloned Page's stored social URL
      // must not advertise the internal slug (ADR-0052).
      url: canonical,
      type: "website",
    },
    twitter: {
      ...head?.twitter,
      ...(ogTitle ? { title: ogTitle } : {}),
      ...(ogDescription ? { description: ogDescription } : {}),
    },
  };
}
