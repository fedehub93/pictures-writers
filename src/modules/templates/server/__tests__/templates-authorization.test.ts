import { randomUUID } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Unlike the round-trip suite, this file uses the REAL `@/trpc/init`: the
// FORBIDDEN behavior under test lives in its middleware. Only the session
// lookup and the Next.js request primitives are mocked, so the permission
// check runs against the real catalog and the real role rows.
vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
  unstable_cache: (callback: unknown) => callback,
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect:${url}`);
  },
}));

vi.mock("@/shared/lib/auth", () => ({
  auth: { api: { getSession: vi.fn() } },
}));

import { createCallerFactory, createTRPCRouter } from "@/trpc/init";
import { auth } from "@/shared/lib/auth";
import { requirePermission } from "@/shared/lib/auth-utils";
import { PERMISSIONS } from "@/shared/lib/permissions";
import { db } from "@/shared/lib/db";

import { pageTemplatesRouter } from "../procedures";

// Mounted under its production key so the middleware path carries the
// `pageTemplates.` prefix the path-derived permission mapping reads: a caller
// built from the bare router would see only `publish` and never hit the alias.
const createCaller = createCallerFactory(
  createTRPCRouter({ pageTemplates: pageTemplatesRouter }),
);

const createdUserIds: string[] = [];
const createdRoleIds: string[] = [];

function mockSession(userId: string | null) {
  vi.mocked(auth.api.getSession).mockResolvedValue(
    userId === null ? null : ({ id: userId } as never),
  );
}

async function createUserWithPermissions(permissionKeys: string[]) {
  const role = await db.role.create({
    data: {
      key: `page-templates-test-${randomUUID()}`,
      name: `Page templates test ${randomUUID()}`,
      isActive: true,
      permissions: {
        create: permissionKeys.map((key) => ({
          permission: { connect: { key } },
        })),
      },
    },
  });
  createdRoleIds.push(role.id);

  const user = await db.user.create({
    data: {
      email: `user-${randomUUID()}@example.com`,
      roleId: role.id,
    },
    select: { id: true },
  });
  createdUserIds.push(user.id);

  return user;
}

beforeEach(() => {
  createdUserIds.length = 0;
  createdRoleIds.length = 0;
});

afterEach(async () => {
  if (createdUserIds.length > 0) {
    await db.user.deleteMany({ where: { id: { in: createdUserIds } } });
  }
  if (createdRoleIds.length > 0) {
    await db.role.deleteMany({ where: { id: { in: createdRoleIds } } });
  }
});

describe("pageTemplates procedures without permission", () => {
  it("rejects every mutation with FORBIDDEN", async () => {
    const user = await createUserWithPermissions(["posts.read"]);
    mockSession(user.id);
    const caller = createCaller({});

    await expect(
      caller.pageTemplates.create({ pageType: "POST_DETAIL", name: "Nope" }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      caller.pageTemplates.update({ id: randomUUID(), rootId: randomUUID(), puckData: null }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      caller.pageTemplates.publish({ id: randomUUID(), rootId: randomUUID() }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      caller.pageTemplates.unpublish({ rootId: randomUUID() }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.pageTemplates.delete({ rootId: randomUUID() })).rejects.toMatchObject(
      { code: "FORBIDDEN" },
    );
    await expect(
      caller.pageTemplates.assignDefault({
        pageType: "POST_DETAIL",
        templateRootId: randomUUID(),
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      caller.pageTemplates.assignCategory({
        pageType: "POST_DETAIL",
        categoryId: randomUUID(),
        templateRootId: randomUUID(),
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("redirects the admin route gate away from the section", async () => {
    const user = await createUserWithPermissions(["posts.read"]);
    mockSession(user.id);

    await expect(
      requirePermission(PERMISSIONS.PAGE_TEMPLATES_READ),
    ).rejects.toThrow("redirect:/sign-in");
  });

  it("redirects the builder route gate without the update permission", async () => {
    // A reader can list templates but never reach the canvas: the editor page
    // gates on update, not read.
    const user = await createUserWithPermissions([
      PERMISSIONS.PAGE_TEMPLATES_READ,
      PERMISSIONS.PAGE_TEMPLATES_PUBLISH,
    ]);
    mockSession(user.id);

    await expect(
      requirePermission(PERMISSIONS.PAGE_TEMPLATES_UPDATE),
    ).rejects.toThrow("redirect:/sign-in");
  });

  it("rejects an anonymous caller with UNAUTHORIZED", async () => {
    mockSession(null);
    const caller = createCaller({});

    await expect(
      caller.pageTemplates.unpublish({ rootId: randomUUID() }),
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });
});

describe("pageTemplates procedures with permission", () => {
  it("lets an update-capable editor reach the domain layer", async () => {
    const user = await createUserWithPermissions([
      PERMISSIONS.PAGE_TEMPLATES_UPDATE,
    ]);
    mockSession(user.id);
    const caller = createCaller({});

    // The permission gate passed: the rejection is the domain layer's
    // NOT_FOUND for an unknown root, not FORBIDDEN.
    await expect(
      caller.pageTemplates.update({ id: randomUUID(), rootId: randomUUID(), puckData: null }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("lets a publish-capable editor publish, unpublish and assign", async () => {
    const user = await createUserWithPermissions([
      PERMISSIONS.PAGE_TEMPLATES_PUBLISH,
    ]);
    mockSession(user.id);
    const caller = createCaller({});

    await expect(
      caller.pageTemplates.unpublish({ rootId: randomUUID() }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      caller.pageTemplates.publish({ id: randomUUID(), rootId: randomUUID() }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      caller.pageTemplates.assignDefault({
        pageType: "POST_DETAIL",
        templateRootId: randomUUID(),
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("keeps assign mutations gated on publish even with other actions", async () => {
    // update alone must not be enough: assignment changes what visitors see
    // immediately, so it requires publish explicitly (ADR-0057).
    const user = await createUserWithPermissions([
      PERMISSIONS.PAGE_TEMPLATES_UPDATE,
      PERMISSIONS.PAGE_TEMPLATES_DELETE,
    ]);
    mockSession(user.id);
    const caller = createCaller({});

    await expect(
      caller.pageTemplates.assignDefault({
        pageType: "POST_DETAIL",
        templateRootId: randomUUID(),
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      caller.pageTemplates.assignCategory({
        pageType: "POST_DETAIL",
        categoryId: randomUUID(),
        templateRootId: randomUUID(),
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
