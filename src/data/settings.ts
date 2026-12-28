import { cache } from "react";

import { SocialEntityType } from "@/generated/prisma";

import { db } from "@/lib/db";
import { SettingsWithScriptsAndSocials } from "@/types";
import { DEFAULT_SOCIAL_CHANNEL_VALUES } from "@/constants";

/**
 * One advisory-lock key for the one-time Installation bootstrap. `next build`
 * prerenders several pages with more than one worker, and more than one of them
 * can find no settings row at the same moment; the lock makes the second reader
 * see the first one's row instead of creating a second Installation. The lock
 * is transaction-scoped, so it is released when the bootstrap ends.
 */
const SETTINGS_BOOTSTRAP_LOCK_KEY = 0x53455453; // "SETS"

/**
 * The layout, its metadata and the page below it all read the Installation's
 * settings in one render. `cache` keeps that to one query per request, so a
 * cold render does not pay for the same row several times.
 */
export const getSettings = cache(
  async (): Promise<SettingsWithScriptsAndSocials> => {
    const settings =
      (await db.settings.findFirst({ include: { seo: true } })) ??
      (await createDefaultSettings());

    const socials = await getSocials(settings.id);
    const siteUrl = settings.siteUrl?.trim().replace(/\/+$/, "") || null;

    return {
      ...settings,
      siteUrl,
      socials: [...socials],
      siteShopUrl: siteUrl ? `${siteUrl}/shop` : "",
    };
  },
);

/**
 * The origin the Installation is served on, recorded once by the first run.
 * `null` before it is recorded, so a caller that must emit an absolute URL can
 * degrade rather than compose an address from `null`.
 */
export const getCanonicalUrl = async (): Promise<string | null> => {
  const { siteUrl } = await getSettings();
  const normalized = siteUrl?.trim().replace(/\/+$/, "");

  return normalized ? normalized : null;
};

/**
 * The recorded locale for a write that must seed a metadata default on a
 * content row before any render reads it. It reads the Settings row directly
 * rather than going through `getSettings`, so a content write never creates the
 * Installation row as a side effect and never runs the bootstrap transaction.
 */
export const getSiteLocale = async (): Promise<string | null> => {
  const settings = await db.settings.findFirst({ select: { locale: true } });

  return settings?.locale?.trim() || null;
};

/**
 * Creates the Installation's settings and SEO rows once. The second read under
 * the lock is what makes a concurrent bootstrap converge: the worker that lost
 * the race returns the winner's rows instead of inserting a duplicate.
 */
const createDefaultSettings = async () => {
  return db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${SETTINGS_BOOTSTRAP_LOCK_KEY})`;

    const existing = await tx.settings.findFirst({ include: { seo: true } });

    if (existing) {
      return existing;
    }

    const settings = await tx.settings.create({
      // No default site name: a row the bootstrap creates (the build against
      // the disposable database) belongs to no Installation, so it carries no
      // name either. The first run records the Installation's own identity.
      data: {},
    });

    const seoSettings = await tx.seo.create({
      data: {
        title: "Site",
        version: 1,
      },
    });

    return tx.settings.update({
      where: { id: settings.id },
      data: {
        seoId: seoSettings.id,
      },
      include: {
        seo: true,
      },
    });
  });
};

const getSocials = async (settingsId: string) => {
  const where = { entityType: SocialEntityType.SITE, entityId: settingsId };

  const existing = await db.socialChannel.findMany({ where });

  if (existing.length > 0) {
    return existing;
  }

  // `skipDuplicates` makes a concurrent insert a no-op, so two workers that
  // both found no channels write one set between them instead of failing on
  // the (key, entityId, entityType) unique constraint.
  await db.socialChannel.createMany({
    data: DEFAULT_SOCIAL_CHANNEL_VALUES.map((channel) => ({
      key: channel.key,
      url: channel.url,
      entityType: SocialEntityType.SITE,
      entityId: settingsId,
    })),
    skipDuplicates: true,
  });

  return db.socialChannel.findMany({ where });
};
