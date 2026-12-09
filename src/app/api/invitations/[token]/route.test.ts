import { randomUUID } from "node:crypto";

import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.BETTER_AUTH_URL = "http://localhost:3000";
  process.env.BETTER_AUTH_SECRET = "invitation-test-secret-at-least-32-characters";
});

import { db } from "@/shared/lib/db";
import { auth } from "@/lib/auth";
import { auth as sharedAuth } from "@/shared/lib/auth";
import { ADMIN_ROLE_KEY } from "@/modules/roles/constants";
import {
  createInvitationToken,
  invitationExpiry,
} from "@/modules/users/lib/invitation-token";

import { POST } from "./route";

const createdUserIds: string[] = [];
const invitationIds: string[] = [];

describe("invitation acceptance and closed public sign-up", () => {
  let adminRoleId: string;
  let inviterId: string;

  beforeAll(async () => {
    const role = await db.role.findUniqueOrThrow({
      where: { key: ADMIN_ROLE_KEY },
      select: { id: true },
    });
    adminRoleId = role.id;

    const inviter = await db.user.create({
      data: { email: `inviter-${randomUUID()}@example.com`, roleId: adminRoleId },
      select: { id: true },
    });
    inviterId = inviter.id;
  });

  afterEach(async () => {
    await db.invitation.deleteMany({ where: { id: { in: invitationIds } } });
    invitationIds.length = 0;
    await db.user.deleteMany({ where: { id: { in: createdUserIds } } });
    createdUserIds.length = 0;
    await db.user.deleteMany({
      where: { email: { contains: "invitee-" } },
    });
  });

  afterAll(async () => {
    await db.invitation.deleteMany({ where: { createdById: inviterId } });
    await db.user.deleteMany({ where: { id: inviterId } });
  });

  async function invite(email: string) {
    const { token, tokenHash } = createInvitationToken();
    const invitation = await db.invitation.create({
      data: {
        email,
        tokenHash,
        expiresAt: invitationExpiry(),
        roleId: adminRoleId,
        createdById: inviterId,
      },
      select: { id: true },
    });

    invitationIds.push(invitation.id);

    return { token, invitationId: invitation.id };
  }

  function accept(token: string, body: Record<string, unknown>) {
    return POST(
      new Request(`http://localhost/api/invitations/${token}/`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      }),
      { params: Promise.resolve({ token }) },
    );
  }

  it("creates an active user with the invited role when the token is accepted", async () => {
    const email = `invitee-${randomUUID()}@example.com`;
    const { token, invitationId } = await invite(email);

    const response = await accept(token, {
      password: "correct horse battery staple",
      firstName: "Invited",
      lastName: "Person",
    });

    expect(response.status).toBe(200);

    const user = await db.user.findUniqueOrThrow({
      where: { email },
      select: {
        id: true,
        accountStatus: true,
        emailVerified: true,
        roleId: true,
        firstName: true,
        lastName: true,
      },
    });
    createdUserIds.push(user.id);

    expect(user.accountStatus).toBe("ACTIVE");
    expect(user.emailVerified).toBe(true);
    expect(user.roleId).toBe(adminRoleId);
    expect(user.firstName).toBe("Invited");
    expect(user.lastName).toBe("Person");

    const invitation = await db.invitation.findUniqueOrThrow({
      where: { id: invitationId },
      select: { status: true, acceptedAt: true },
    });
    expect(invitation.status).toBe("ACCEPTED");
    expect(invitation.acceptedAt).not.toBeNull();
  });

  it("keeps both auth configurations closed to public sign-up", async () => {
    for (const [index, instance] of [auth, sharedAuth].entries()) {
      const email = `invitee-both-${index}-${randomUUID()}@example.com`;

      await expect(
        instance.api.signUpEmail({
          body: { name: "Public User", email, password: "public-password" },
        }),
      ).rejects.toThrow();

      await expect(db.user.findUnique({ where: { email } })).resolves.toBeNull();
    }
  });

  it("refuses a public sign-up even while a pending invitation exists", async () => {
    const email = `invitee-${randomUUID()}@example.com`;
    await invite(email);

    await expect(
      auth.api.signUpEmail({
        body: { name: "Public User", email, password: "public-password" },
      }),
    ).rejects.toThrow();

    await expect(db.user.findUnique({ where: { email } })).resolves.toBeNull();
  });
});
