import { randomUUID } from "node:crypto";

import type { Data } from "@puckeditor/core";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { ContentStatus } from "@/generated/prisma";
import { db } from "@/shared/lib/db";

import {
  getHomePage,
  getPublishedPageBySlug,
  getPublishedPagesBuilding,
} from "../queries";
import { HOME_PAGE_SLUG } from "../../constants";

let settingsId: string;
let originalHomePageId: string | null = null;
const rootIds: string[] = [];

type PageOptions = {
  slug?: string;
  title?: string;
  published?: boolean;
  puckData?: Data | null;
};

/**
 * A Page root with one version, optionally live. Mirrors the shape the public
 * reads expect: `currentVersion` is always set, `liveVersion` only when the
 * page was published.
 */
async function createPage({
  slug = `page-${randomUUID()}`,
  title = "Page",
  published = false,
  puckData = null,
}: PageOptions = {}) {
  const root = await db.pageRoot.create({
    data: {
      slug,
      versions: {
        create: {
          title,
          version: 1,
          status: published ? ContentStatus.PUBLISHED : ContentStatus.DRAFT,
          publishedAt: published ? new Date() : null,
          ...(puckData === null
            ? {}
            : { puckData: puckData as PrismaJson.PuckData }),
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
        ? {
            liveVersionId: root.versions[0]!.id,
            firstPublishedAt: new Date(),
          }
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
  const settings = await db.settings.findFirstOrThrow({
    select: { id: true, homePageId: true },
  });
  settingsId = settings.id;
  originalHomePageId = settings.homePageId;
});

beforeEach(async () => {
  rootIds.length = 0;
  await db.settings.update({
    where: { id: settingsId },
    data: { homePageId: originalHomePageId },
  });
});

afterEach(async () => {
  // The reference is RESTRICT, so it is cleared before its Page is removed.
  await db.settings.update({
    where: { id: settingsId },
    data: { homePageId: originalHomePageId },
  });

  if (rootIds.length > 0) {
    await db.pageRoot.deleteMany({ where: { id: { in: rootIds } } });
  }
  rootIds.length = 0;
});

afterAll(async () => {
  await db.settings.update({
    where: { id: settingsId },
    data: { homePageId: originalHomePageId },
  });
});

describe("the Installation Home", () => {
  it("resolves the assigned Page's live version", async () => {
    const root = await createPage({
      slug: HOME_PAGE_SLUG,
      title: "Home",
      published: true,
      puckData: { root: {}, content: [] },
    });
    await assignHome(root.id);

    const home = await getHomePage();

    expect(home).not.toBeNull();
    expect(home!.id).toBe(root.versions[0]!.id);
    expect(home!.rootId).toBe(root.id);
    expect(home!.slug).toBe(HOME_PAGE_SLUG);
    expect(home!.title).toBe("Home");
    expect(home!.puckData).toEqual({ root: {}, content: [] });
  });

  it("returns the fallback state when no Home is assigned", async () => {
    await createPage({ published: true });

    await expect(getHomePage()).resolves.toBeNull();
  });

  it("returns the fallback state when the assigned Page has no live version", async () => {
    const root = await createPage({ slug: HOME_PAGE_SLUG, published: false });
    await assignHome(root.id);

    await expect(getHomePage()).resolves.toBeNull();
  });

  it("follows the live version, not a newer draft", async () => {
    const root = await createPage({
      slug: HOME_PAGE_SLUG,
      title: "Live Home",
      published: true,
    });

    const liveVersionId = root.versions[0]!.id;
    const draft = await db.pageVersion.create({
      data: {
        rootId: root.id,
        version: 2,
        status: ContentStatus.CHANGED,
        title: "Draft Home",
      },
    });
    await db.pageRoot.update({
      where: { id: root.id },
      data: { currentVersionId: draft.id },
    });
    await assignHome(root.id);

    const home = await getHomePage();

    expect(home!.id).toBe(liveVersionId);
    expect(home!.title).toBe("Live Home");
  });

  it("resolves a live Home even when its document was never saved", async () => {
    const root = await createPage({ slug: HOME_PAGE_SLUG, published: true });
    await assignHome(root.id);

    const home = await getHomePage();

    expect(home).not.toBeNull();
    expect(home!.puckData).toBeNull();
  });

  it("does not serve the Home at its internal slug", async () => {
    const root = await createPage({
      slug: HOME_PAGE_SLUG,
      title: "Home",
      published: true,
      puckData: { root: {}, content: [] },
    });
    await assignHome(root.id);

    await expect(getPublishedPageBySlug(HOME_PAGE_SLUG)).resolves.toBeNull();

    const building = await getPublishedPagesBuilding();
    expect(building.some((page) => page.slug === HOME_PAGE_SLUG)).toBe(false);
  });

  it("keeps serving a published Page that is not the Home at its slug", async () => {
    const root = await createPage({ published: true });

    const page = await getPublishedPageBySlug(root.slug);

    expect(page).not.toBeNull();
    expect(page!.rootId).toBe(root.id);
  });

  it("refuses to delete the Page while it is the Home", async () => {
    const root = await createPage({ slug: HOME_PAGE_SLUG, published: true });
    await assignHome(root.id);

    await expect(db.pageRoot.delete({ where: { id: root.id } })).rejects.toThrow();
    await expect(
      db.pageRoot.findUnique({ where: { id: root.id } }),
    ).resolves.not.toBeNull();
  });

  it("allows a Page to be the Home of at most one Installation", async () => {
    const root = await createPage({ slug: HOME_PAGE_SLUG, published: true });
    await assignHome(root.id);

    await expect(
      db.settings.create({ data: { homePageId: root.id } }),
    ).rejects.toThrow();
  });
});
