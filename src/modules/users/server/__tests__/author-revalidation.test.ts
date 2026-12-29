import { randomUUID } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));

vi.mock("@/lib/auth-service", () => ({
  authAdmin: vi.fn(async () => ({ id: "admin-user" })),
}));

vi.mock("@/trpc/init", async () => {
  const { initTRPC } = await import("@trpc/server");
  const superjson = (await import("superjson")).default;
  const t = initTRPC.create({ transformer: superjson });

  return {
    createTRPCRouter: t.router,
    createCallerFactory: t.createCallerFactory,
    baseProcedure: t.procedure,
    protectedProcedure: t.procedure,
    permissionProcedure: () => t.procedure,
  };
});

import { revalidatePath } from "next/cache";

import { createCallerFactory } from "@/trpc/init";
import { db } from "@/shared/lib/db";

import { PATCH } from "@/app/api/users/[userId]/route";

import { usersRouter } from "../procedures";

const createCaller = createCallerFactory(usersRouter);

const userIds: string[] = [];
const roleIds: string[] = [];

async function createUser(data: { roleId: string; firstName?: string }) {
  const user = await db.user.create({
    data: {
      email: `author-${randomUUID()}@example.com`,
      accountStatus: "ACTIVE",
      ...data,
    },
  });
  userIds.push(user.id);
  return user;
}

async function createRole() {
  const suffix = randomUUID();
  const role = await db.role.create({
    data: { key: `author-role-${suffix}`, name: `Author role ${suffix}` },
  });
  roleIds.push(role.id);
  return role;
}

beforeEach(() => {
  vi.mocked(revalidatePath).mockClear();
  userIds.length = 0;
  roleIds.length = 0;
});

afterEach(async () => {
  if (userIds.length > 0) {
    await db.user.deleteMany({ where: { id: { in: userIds } } });
  }
  if (roleIds.length > 0) {
    await db.role.deleteMany({ where: { id: { in: roleIds } } });
  }
});

describe("author edits revalidate public surfaces", () => {
  it("revalidates post surfaces when a user profile is updated through tRPC", async () => {
    const role = await createRole();
    const actor = await createUser({ roleId: role.id });
    const target = await createUser({ roleId: role.id, firstName: "Old" });
    const caller = createCaller({
      userId: actor.id,
      auth: { id: actor.id },
    });

    await caller.update({
      id: target.id,
      roleId: role.id,
      firstName: "Ada",
      lastName: "Lovelace",
    });

    expect(revalidatePath).toHaveBeenCalledWith("/blog");
    expect(revalidatePath).toHaveBeenCalledWith(
      "/(home)/(routes)/blog/[slug]",
      "page",
    );
    expect(revalidatePath).toHaveBeenCalledWith("/");
    expect(revalidatePath).toHaveBeenCalledWith(
      "/(home)/(routes)/[...slug]",
      "page",
    );
  });

  it("revalidates post surfaces when a user profile is updated through the legacy route", async () => {
    const target = await createUser({
      roleId: (await createRole()).id,
      firstName: "Old",
    });

    const response = await PATCH(
      new Request(`http://localhost/api/users/${target.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ firstName: "Grace", lastName: "Hopper" }),
      }) as never,
      { params: Promise.resolve({ userId: target.id }) },
    );

    expect(response.status).toBe(200);
    expect(revalidatePath).toHaveBeenCalledWith("/blog");
    expect(revalidatePath).toHaveBeenCalledWith(
      "/(home)/(routes)/blog/[slug]",
      "page",
    );
  });
});
