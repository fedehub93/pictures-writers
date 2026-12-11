import { randomUUID } from "node:crypto";

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.BETTER_AUTH_URL = "https://first-run.test";
  process.env.BETTER_AUTH_SECRET = "first-run-test-secret-at-least-32-characters";
});

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));

import { revalidatePath } from "next/cache";

import { db } from "@/shared/lib/db";
import { ADMIN_ROLE_KEY } from "@/modules/roles/constants";
import { hasActiveAdministrator } from "@/modules/users/server/administrators";

import { POST } from "./route";

const ORIGIN = "https://first-run.test";
const SECRET = "first-run-test-bootstrap-secret";

type StoredSettings = {
  id: string;
  siteName: string | null;
  siteUrl: string | null;
};

let originalSettings: StoredSettings | null = null;
let adminRoleId: string;
let createdEmails: string[];

function bootstrapBody(overrides: Record<string, unknown> = {}) {
  const email = (overrides.email as string | undefined) ?? `admin-${randomUUID()}@example.com`;
  createdEmails.push(email);

  return {
    secret: SECRET,
    siteName: "Test Installation",
    siteUrl: ORIGIN,
    name: "First Administrator",
    email,
    password: "correct horse battery staple",
    ...overrides,
  };
}

function request(body: unknown) {
  return new Request("http://localhost/api/bootstrap/", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/bootstrap", () => {
  const originalBootstrapSecret = process.env.BOOTSTRAP_SECRET;

  beforeAll(async () => {
    const role = await db.role.findUniqueOrThrow({
      where: { key: ADMIN_ROLE_KEY },
      select: { id: true },
    });
    adminRoleId = role.id;
    originalSettings = await db.settings.findFirst({
      select: { id: true, siteName: true, siteUrl: true },
    });
  });

  beforeEach(async () => {
    process.env.BOOTSTRAP_SECRET = SECRET;
    createdEmails = [];
    vi.mocked(revalidatePath).mockClear();
    await db.user.deleteMany({ where: { roleId: adminRoleId } });
  });

  afterEach(async () => {
    await db.user.deleteMany({ where: { roleId: adminRoleId } });
    await db.user.deleteMany({ where: { email: { in: createdEmails } } });

    if (originalSettings) {
      await db.settings.update({
        where: { id: originalSettings.id },
        data: {
          siteName: originalSettings.siteName,
          siteUrl: originalSettings.siteUrl,
        },
      });
    } else {
      await db.settings.updateMany({
        data: { siteName: null, siteUrl: null },
      });
    }
  });

  afterAll(async () => {
    if (originalBootstrapSecret === undefined) {
      delete process.env.BOOTSTRAP_SECRET;
    } else {
      process.env.BOOTSTRAP_SECRET = originalBootstrapSecret;
    }
  });

  it("returns 401 and creates nothing with a missing secret", async () => {
    const body = bootstrapBody();
    const response = await POST(request({ ...body, secret: undefined }));

    expect(response.status).toBe(401);
    await expect(db.user.findUnique({ where: { email: body.email } })).resolves.toBeNull();
  });

  it("returns 401 and creates nothing with a wrong secret", async () => {
    const body = bootstrapBody();
    const response = await POST(request({ ...body, secret: "wrong-secret" }));

    expect(response.status).toBe(401);
    await expect(db.user.findUnique({ where: { email: body.email } })).resolves.toBeNull();
  });

  it("refuses a canonical URL that is not the auth origin", async () => {
    const body = bootstrapBody({ siteUrl: "https://another-site.test" });
    const response = await POST(request(body));

    expect(response.status).toBe(400);
    await expect(db.user.findUnique({ where: { email: body.email } })).resolves.toBeNull();
  });

  it("creates an active admin, records the name and canonical URL, and signs the user in", async () => {
    const body = bootstrapBody();
    const response = await POST(request(body));

    expect(response.status).toBe(200);

    const user = await db.user.findUniqueOrThrow({
      where: { email: body.email },
      select: {
        id: true,
        accountStatus: true,
        emailVerified: true,
        role: true,
        roleDefinition: { select: { key: true } },
        sessions: { select: { token: true } },
        accounts: { select: { issuer: true } },
      },
    });

    expect(user.accountStatus).toBe("ACTIVE");
    expect(user.emailVerified).toBe(true);
    expect(user.role).toBe("ADMIN");
    expect(user.roleDefinition?.key).toBe("ADMIN");
    expect(user.accounts[0]?.issuer).toBe("local:credential");
    expect(user.sessions.length).toBeGreaterThan(0);

    const setCookies = response.headers.getSetCookie();
    expect(setCookies.length).toBeGreaterThan(0);
    expect(setCookies.join(";")).toContain("session_token");

    const settings = await db.settings.findFirstOrThrow({
      select: { siteName: true, siteUrl: true },
    });
    expect(settings.siteName).toBe("Test Installation");
    expect(settings.siteUrl).toBe(ORIGIN);

    // The layout scope is what refreshes the sitemap and llms files as well as
    // the home page; a page-scoped call would leave the neutral files behind.
    // `robots.txt` is generated per request and needs no revalidation.
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
    expect(revalidatePath).toHaveBeenCalledWith("/sitemap.xml");
  });

  it("refuses a second attempt and creates no second administrator", async () => {
    const first = bootstrapBody();
    await expect(POST(request(first)).then((response) => response.status)).resolves.toBe(200);

    const second = bootstrapBody();
    const response = await POST(request(second));

    expect(response.status).toBe(409);
    await expect(db.user.findUnique({ where: { email: second.email } })).resolves.toBeNull();
    await expect(hasActiveAdministrator()).resolves.toBe(true);

    const administrators = await db.user.count({ where: { roleId: adminRoleId } });
    expect(administrators).toBe(1);
  });
});
