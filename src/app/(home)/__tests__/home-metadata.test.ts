import { randomUUID } from "node:crypto";

import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";

import { ContentStatus } from "@/generated/prisma";
import { db } from "@/shared/lib/db";

import { getSettings } from "@/data/settings";

import { HOME_PAGE_SLUG } from "@/modules/pages/constants";

import { getHomeMetadata } from "../_components/seo/home-metadata";

const SITE_URL = "https://home-metadata.example";
const INSTALLATION_TITLE = "Installation title";
const INSTALLATION_DESCRIPTION = "Installation description";

let settingsId: string;
let settingsSeoId: string;
let originalHomePageId: string | null = null;
let originalSiteUrl: string | null = null;
let originalSeo: {
  title: string;
  description: string | null;
  noIndex: boolean;
  noFollow: boolean;
} | null = null;

const rootIds: string[] = [];
const seoIds: string[] = [];

type HomeSeo = {
  title: string;
  description?: string | null;
  canonicalUrl?: string | null;
  noIndex?: boolean;
  noFollow?: boolean;
  ogTwitterUrl?: string | null;
};

type HomeOptions = {
  published?: boolean;
  seo?: HomeSeo | null;
};

/**
 * A Page root with one version, optionally live. A Home always has the normal
 * Page shape; `seo` is nullable so the fallback path can be exercised.
 */
async function createPage({ published = true, seo = null }: HomeOptions = {}) {
  let seoId: string | null = null;

  if (seo) {
    const row = await db.seo.create({
      data: {
        title: seo.title,
        description: seo.description ?? null,
        canonicalUrl: seo.canonicalUrl ?? null,
        ogTwitterUrl: seo.ogTwitterUrl ?? null,
        noIndex: seo.noIndex ?? false,
        noFollow: seo.noFollow ?? false,
        version: 1,
      },
    });
    seoIds.push(row.id);
    seoId = row.id;
  }

  const root = await db.pageRoot.create({
    data: {
      slug: `home-${randomUUID()}`,
      versions: {
        create: {
          title: "Home",
          version: 1,
          status: published ? ContentStatus.PUBLISHED : ContentStatus.DRAFT,
          publishedAt: published ? new Date() : null,
          seoId,
        },
      },
    },
    include: { versions: true },
  });
  rootIds.push(root.id);

  await db.pageRoot.update({
    where: { id: root.id },
    data: {
      currentVersionId: root.versions[0]!.id,
      ...(published
        ? { liveVersionId: root.versions[0]!.id, firstPublishedAt: new Date() }
        : {}),
    },
  });

  return root;
}

async function assignHome(rootId: string) {
  await db.settings.update({
    where: { id: settingsId },
    data: { homePageId: rootId },
  });
}

beforeAll(async () => {
  await getSettings();

  const settings = await db.settings.findFirstOrThrow({
    include: { seo: true },
  });

  settingsId = settings.id;
  settingsSeoId = settings.seo!.id;
  originalHomePageId = settings.homePageId;
  originalSiteUrl = settings.siteUrl;
  originalSeo = settings.seo
    ? {
        title: settings.seo.title,
        description: settings.seo.description,
        noIndex: settings.seo.noIndex,
        noFollow: settings.seo.noFollow,
      }
    : null;
});

beforeEach(async () => {
  rootIds.length = 0;
  seoIds.length = 0;

  await db.settings.update({
    where: { id: settingsId },
    data: { siteUrl: SITE_URL, homePageId: originalHomePageId },
  });

  await db.seo.update({
    where: { id: settingsSeoId },
    data: {
      title: INSTALLATION_TITLE,
      description: INSTALLATION_DESCRIPTION,
      noIndex: false,
      noFollow: false,
    },
  });
});

afterEach(async () => {
  await db.settings.update({
    where: { id: settingsId },
    data: { homePageId: originalHomePageId },
  });

  if (rootIds.length > 0) {
    await db.pageRoot.deleteMany({ where: { id: { in: rootIds } } });
  }
  if (seoIds.length > 0) {
    await db.seo.deleteMany({ where: { id: { in: seoIds } } });
  }
});

afterAll(async () => {
  await db.settings.update({
    where: { id: settingsId },
    data: { homePageId: originalHomePageId, siteUrl: originalSiteUrl },
  });

  if (originalSeo) {
    await db.seo.update({ where: { id: settingsSeoId }, data: originalSeo });
  }
});

describe("the Home metadata", () => {
  it("uses the live Home SEO and keeps `/` as the canonical", async () => {
    const root = await createPage({
      seo: { title: "Editorial Home", description: "Benvenuto nella Home" },
    });
    await assignHome(root.id);

    const metadata = await getHomeMetadata();

    expect(metadata?.title).toBe("Editorial Home");
    expect(metadata?.description).toBe("Benvenuto nella Home");
    expect(metadata?.alternates?.canonical).toBe(`${SITE_URL}/`);
  });

  it("never exposes the Home's internal slug in the metadata", async () => {
    const root = await createPage({
      seo: { title: "Editorial Home", description: "Benvenuto" },
    });
    await assignHome(root.id);

    const metadata = await getHomeMetadata();

    expect(JSON.stringify(metadata)).not.toContain(root.slug);
  });

  it("fills absent Home fields from the Installation metadata", async () => {
    const root = await createPage({
      seo: { title: "   ", description: null },
    });
    await assignHome(root.id);

    const metadata = await getHomeMetadata();

    expect(metadata?.title).toBe(INSTALLATION_TITLE);
    expect(metadata?.description).toBe(INSTALLATION_DESCRIPTION);
  });

  it("reads the other Home SEO fields", async () => {
    const root = await createPage({
      seo: {
        title: "Editorial Home",
        noIndex: true,
        noFollow: true,
      },
    });
    await assignHome(root.id);

    const metadata = await getHomeMetadata();

    expect(metadata?.robots).toMatchObject({ index: false, follow: false });
    expect(metadata?.openGraph?.url).toBe(`${SITE_URL}/`);
  });

  it("keeps `/` as the canonical even when the Home SEO names another one", async () => {
    const root = await createPage({
      seo: {
        title: "Editorial Home",
        canonicalUrl: "https://elsewhere.example/original/",
      },
    });
    await assignHome(root.id);

    const metadata = await getHomeMetadata();

    expect(metadata?.alternates?.canonical).toBe(`${SITE_URL}/`);
  });

  it("never advertises the internal slug through a stale social URL", async () => {
    const root = await createPage({
      seo: {
        title: "Editorial Home",
        ogTwitterUrl: `${SITE_URL}/${HOME_PAGE_SLUG}/`,
      },
    });
    await assignHome(root.id);

    const metadata = await getHomeMetadata();

    expect(metadata?.openGraph?.url).toBe(`${SITE_URL}/`);
    expect(JSON.stringify(metadata)).not.toContain(`/${HOME_PAGE_SLUG}/`);
  });

  it("falls back to the Installation metadata when there is no live Home", async () => {
    const unpublished = await createPage({
      published: false,
      seo: { title: "Draft Home", description: "Bozza" },
    });
    await assignHome(unpublished.id);

    const metadata = await getHomeMetadata();

    expect(metadata?.title).toBe(INSTALLATION_TITLE);
    expect(metadata?.description).toBe(INSTALLATION_DESCRIPTION);
    expect(metadata?.alternates?.canonical).toBe(`${SITE_URL}/`);
  });

  it("falls back to the Installation metadata when no Home is assigned", async () => {
    await db.settings.update({
      where: { id: settingsId },
      data: { homePageId: null },
    });

    const metadata = await getHomeMetadata();

    expect(metadata?.title).toBe(INSTALLATION_TITLE);
    expect(metadata?.description).toBe(INSTALLATION_DESCRIPTION);
    expect(metadata?.alternates?.canonical).toBe(`${SITE_URL}/`);
  });
});
