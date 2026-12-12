import { randomUUID } from "node:crypto";

import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));

// Records the permission each explicitly gated procedure is registered with,
// so the publish-authority requirement is pinned even though the middleware
// itself is replaced below.
const { permissionChecks } = vi.hoisted(() => ({
  permissionChecks: [] as string[],
}));

// The procedures only need the router builders, not the auth middleware. This
// mock swaps the permission procedure for a plain one so the adoption flows can
// be exercised against the test database without a session.
vi.mock("@/trpc/init", async () => {
  const { initTRPC } = await import("@trpc/server");
  const superjson = (await import("superjson")).default;
  const t = initTRPC.create({ transformer: superjson });

  return {
    createTRPCRouter: t.router,
    createCallerFactory: t.createCallerFactory,
    baseProcedure: t.procedure,
    protectedProcedure: t.procedure,
    permissionProcedure: (permission: string) => {
      permissionChecks.push(permission);
      return t.procedure;
    },
  };
});

import { revalidatePath } from "next/cache";

import { createCallerFactory } from "@/trpc/init";

import { ContentStatus } from "@/generated/prisma";
import { db } from "@/shared/lib/db";
import { PERMISSIONS } from "@/shared/lib/permissions";

import { HOME_PAGE_SLUG } from "../../constants";
import { getHomePage } from "../queries";
import { pagesRouter } from "../procedures";

const createCaller = createCallerFactory(pagesRouter);

const rootIds: string[] = [];
const userIds: string[] = [];

let settingsId: string;
let originalHomePageId: string | null = null;
let caller: ReturnType<typeof createCaller>;

type PageOptions = {
  published?: boolean;
  slug?: string;
};

async function createPage({
  published = false,
  slug,
}: PageOptions = {}) {
  const marker = randomUUID();
  const created = await caller.create({
    title: `Page ${marker}`,
    slug: slug ?? `page-${marker}`,
  });
  rootIds.push(created.rootId);

  if (published) {
    await caller.publish({ id: created.id, rootId: created.rootId });
  }

  return created;
}

async function assignHome(rootId: string) {
  return caller.assignHome({ rootId });
}

function clearRevalidations() {
  return vi.mocked(revalidatePath).mockClear();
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
  userIds.length = 0;
  clearRevalidations();

  await db.settings.update({
    where: { id: settingsId },
    data: { homePageId: null },
  });

  const user = await db.user.create({
    data: { email: `home-${randomUUID()}@example.com` },
  });
  userIds.push(user.id);
  caller = createCaller({ userId: user.id, auth: { id: user.id } });
});

afterEach(async () => {
  // The Home reference is RESTRICT: clear it before deleting the root it points
  // at, then remove every page this test created.
  await db.settings.update({
    where: { id: settingsId },
    data: { homePageId: null },
  });

  if (rootIds.length > 0) {
    const versions = await db.pageVersion.findMany({
      where: { rootId: { in: rootIds } },
      select: { seoId: true },
    });
    const seoIds = [
      ...new Set(
        versions
          .map((version) => version.seoId)
          .filter((id): id is string => Boolean(id)),
      ),
    ];

    await db.pageRoot.deleteMany({ where: { id: { in: rootIds } } });
    if (seoIds.length > 0) {
      await db.seo.deleteMany({ where: { id: { in: seoIds } } });
    }
  }
  if (userIds.length > 0) {
    await db.user.deleteMany({ where: { id: { in: userIds } } });
  }

  rootIds.length = 0;
  userIds.length = 0;
});

afterAll(async () => {
  await db.settings.update({
    where: { id: settingsId },
    data: { homePageId: originalHomePageId },
  });
});

describe("pagesRouter assignHome", () => {
  it("is gated by the Page publish authority", () => {
    expect(permissionChecks).toContain(PERMISSIONS.PAGES_PUBLISH);
  });

  it("assigns a published Page and writes the internal Home slug", async () => {
    const page = await createPage({ published: true });
    clearRevalidations();

    const assigned = await assignHome(page.rootId);

    expect(assigned).toEqual({
      rootId: page.rootId,
      previousSlug: page.slug,
    });

    const root = await db.pageRoot.findUniqueOrThrow({
      where: { id: page.rootId },
    });
    expect(root.slug).toBe(HOME_PAGE_SLUG);

    const settings = await db.settings.findUniqueOrThrow({
      where: { id: settingsId },
      select: { homePageId: true },
    });
    expect(settings.homePageId).toBe(page.rootId);
  });

  it("refreshes the front page and retires the Page's old slug", async () => {
    const page = await createPage({ published: true });
    clearRevalidations();

    await assignHome(page.rootId);

    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
    expect(revalidatePath).toHaveBeenCalledWith(`/${page.slug}`);
  });

  it("refuses a Page that is not published", async () => {
    const page = await createPage();

    await expect(assignHome(page.rootId)).rejects.toMatchObject({
      code: "CONFLICT",
      message: expect.stringMatching(/pubblicata/),
    });

    const root = await db.pageRoot.findUniqueOrThrow({
      where: { id: page.rootId },
    });
    expect(root.slug).toBe(page.slug);

    const settings = await db.settings.findUniqueOrThrow({
      where: { id: settingsId },
      select: { homePageId: true },
    });
    expect(settings.homePageId).toBeNull();
  });

  it("refuses a second Home", async () => {
    const first = await createPage({ published: true });
    await assignHome(first.rootId);

    const second = await createPage({ published: true });
    await expect(assignHome(second.rootId)).rejects.toMatchObject({
      code: "CONFLICT",
      message: expect.stringMatching(/già una Home/),
    });

    const settings = await db.settings.findUniqueOrThrow({
      where: { id: settingsId },
      select: { homePageId: true },
    });
    expect(settings.homePageId).toBe(first.rootId);

    const secondRoot = await db.pageRoot.findUniqueOrThrow({
      where: { id: second.rootId },
    });
    expect(secondRoot.slug).toBe(second.slug);
  });

  it("refuses an assignment when another Page already owns the internal slug", async () => {
    await createPage({ slug: HOME_PAGE_SLUG });

    const target = await createPage({ published: true });
    await expect(assignHome(target.rootId)).rejects.toMatchObject({
      code: "CONFLICT",
      message: expect.stringMatching(/slug interno/),
    });

    const root = await db.pageRoot.findUniqueOrThrow({
      where: { id: target.rootId },
    });
    expect(root.slug).toBe(target.slug);

    const settings = await db.settings.findUniqueOrThrow({
      where: { id: settingsId },
      select: { homePageId: true },
    });
    expect(settings.homePageId).toBeNull();
  });
});

describe("the Pages list Home marker", () => {
  it("offers the assignment only to Pages with a live version while no Home exists", async () => {
    const published = await createPage({ published: true });
    const draft = await createPage();
    const edited = await createPage({ published: true });
    const homeSlugOnly = await createPage({ slug: HOME_PAGE_SLUG });
    await caller.update({
      id: edited.id,
      rootId: edited.rootId,
      title: "Edited after publishing",
    });

    const { items } = await caller.getMany({});

    expect(items.find((item) => item.rootId === published.rootId)).toMatchObject({
      isHome: false,
      canBecomeHome: true,
    });
    expect(items.find((item) => item.rootId === draft.rootId)).toMatchObject({
      isHome: false,
      canBecomeHome: false,
    });
    // A Page with a live version stays adoptable while its next revision is
    // still a draft: the public content exists, which is what the Home serves.
    expect(items.find((item) => item.rootId === edited.rootId)).toMatchObject({
      isHome: false,
      canBecomeHome: true,
    });
    // The marker comes from the Installation reference, never from the slug.
    expect(items.find((item) => item.rootId === homeSlugOnly.rootId)).toMatchObject({
      isHome: false,
      canBecomeHome: false,
    });
  });

  it("marks the assigned Page as the Home and stops offering the action", async () => {
    const published = await createPage({ published: true });
    const draft = await createPage();
    await assignHome(published.rootId);

    const { items } = await caller.getMany({});

    expect(items.find((item) => item.rootId === published.rootId)).toMatchObject({
      isHome: true,
      canBecomeHome: false,
    });
    expect(items.find((item) => item.rootId === draft.rootId)).toMatchObject({
      isHome: false,
      canBecomeHome: false,
    });
  });

  it("tells the builder header that the open Page is the Home", async () => {
    const page = await createPage({ published: true });

    const before = await caller.getLastByRootId({ rootId: page.rootId });
    expect(before.isHome).toBe(false);

    await assignHome(page.rootId);

    const after = await caller.getLastByRootId({ rootId: page.rootId });
    expect(after.isHome).toBe(true);
  });
});

describe("Home lifecycle protections", () => {
  it("refuses to delete the Home", async () => {
    const page = await createPage({ published: true });
    await assignHome(page.rootId);

    await expect(caller.remove({ id: page.id })).rejects.toMatchObject({
      code: "CONFLICT",
      message: expect.stringMatching(/non può essere eliminata o messa offline/),
    });

    await expect(
      db.pageRoot.findUnique({ where: { id: page.rootId } }),
    ).resolves.not.toBeNull();
  });

  it("refuses to unpublish the Home", async () => {
    const page = await createPage({ published: true });
    await assignHome(page.rootId);

    await expect(caller.unpublish({ id: page.id })).rejects.toMatchObject({
      code: "CONFLICT",
      message: expect.stringMatching(/non può essere eliminata o messa offline/),
    });

    const root = await db.pageRoot.findUniqueOrThrow({
      where: { id: page.rootId },
    });
    expect(root.liveVersionId).toBe(page.id);

    const live = await db.pageVersion.findUniqueOrThrow({
      where: { id: page.id },
    });
    expect(live.status).toBe(ContentStatus.PUBLISHED);
  });

  it("refuses to rewrite the Home's internal slug", async () => {
    const page = await createPage({ published: true });
    await assignHome(page.rootId);

    await expect(
      caller.update({
        id: page.id,
        rootId: page.rootId,
        slug: "another-slug",
      }),
    ).rejects.toMatchObject({
      code: "CONFLICT",
      message: expect.stringMatching(/slug della Home/),
    });

    const root = await db.pageRoot.findUniqueOrThrow({
      where: { id: page.rootId },
    });
    expect(root.slug).toBe(HOME_PAGE_SLUG);
  });

  it("keeps the live Home unchanged while a draft revision is edited", async () => {
    const page = await createPage({ published: true });
    await assignHome(page.rootId);

    const draft = await caller.update({
      id: page.id,
      rootId: page.rootId,
      title: "Draft Home",
    });

    expect(draft.id).not.toBe(page.id);
    expect(draft.status).toBe(ContentStatus.CHANGED);

    const root = await db.pageRoot.findUniqueOrThrow({
      where: { id: page.rootId },
    });
    expect(root.liveVersionId).toBe(page.id);

    const home = await getHomePage();
    expect(home!.id).toBe(page.id);
    expect(home!.title).not.toBe("Draft Home");
  });

  it("publishes the new Home revision and refreshes the front page", async () => {
    const page = await createPage({ published: true });
    await assignHome(page.rootId);

    const draft = await caller.update({
      id: page.id,
      rootId: page.rootId,
      title: "Next Home",
    });
    clearRevalidations();

    await caller.publish({ id: draft.id, rootId: page.rootId });

    const root = await db.pageRoot.findUniqueOrThrow({
      where: { id: page.rootId },
    });
    expect(root.liveVersionId).toBe(draft.id);

    const live = await db.pageVersion.findUniqueOrThrow({
      where: { id: draft.id },
    });
    expect(live.title).toBe("Next Home");

    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });
});
