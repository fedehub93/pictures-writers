import "server-only";

import { createHash, timingSafeEqual } from "node:crypto";

import { NextResponse } from "next/server";
import * as z from "zod";

import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getSettings } from "@/data/settings";
import { createStarterHome } from "@/modules/pages/server/create-starter-home";
import { ADMIN_ROLE_KEY } from "@/modules/roles/constants";
import { hasActiveAdministrator } from "@/modules/users/server/administrators";
import { normalizeOrigin } from "@/shared/lib/origin";
import { revalidateContent } from "@/shared/lib/revalidate-content";
import { withTrustedUserCreation } from "@/shared/lib/user-creation-guard";

/**
 * One advisory-lock key for the one-time first run. Two operators (or the
 * Control plane and an operator) can submit at the same time; the lock makes
 * the second call see the admin the first one committed instead of creating a
 * second Installation administrator.
 */
const BOOTSTRAP_LOCK_KEY = 0x424f4f54; // "BOOT"

const bootstrapSchema = z.object({
  secret: z.string().min(1),
  siteName: z.string().trim().min(1).max(120),
  siteUrl: z.string().trim().min(1),
  name: z.string().trim().min(1).max(200),
  email: z.email(),
  password: z.string().min(8),
});

function hashSecret(secret: string) {
  return createHash("sha256").update(secret).digest();
}

function constantTimeCompare(a: string, b: string) {
  return timingSafeEqual(hashSecret(a), hashSecret(b));
}

/**
 * The first run: creates the Installation's first backoffice administrator
 * through Better Auth's own sign-up, assigns the admin role, records the
 * site name and canonical URL, signs the operator in, and revalidates the
 * neutral pages the image was built with.
 *
 * Refusal is judged by the existence of an active administrator, not by a
 * flag: once the installation has one, the endpoint can never run again. The
 * secret only decides whether the caller is allowed to attempt it.
 */
export async function POST(request: Request) {
  const expectedSecret = process.env.BOOTSTRAP_SECRET;
  const body = (await request.json().catch(() => null)) as
    | { secret?: unknown }
    | null;
  const providedSecret =
    body && typeof body.secret === "string" ? body.secret : null;

  if (
    !expectedSecret ||
    !providedSecret ||
    !constantTimeCompare(providedSecret, expectedSecret)
  ) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  const parsed = bootstrapSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid first-run data" },
      { status: 400 },
    );
  }

  const expectedOrigin = normalizeOrigin(process.env.BETTER_AUTH_URL ?? "");
  const recordedOrigin = normalizeOrigin(parsed.data.siteUrl);

  if (!expectedOrigin) {
    return NextResponse.json(
      { error: "BETTER_AUTH_URL is missing or is not a bare origin" },
      { status: 500 },
    );
  }

  if (!recordedOrigin || recordedOrigin !== expectedOrigin) {
    return NextResponse.json(
      {
        error:
          "The canonical URL must be the origin in BETTER_AUTH_URL, with no path",
      },
      { status: 400 },
    );
  }

  let createdUserId: string | undefined;

  try {
    const outcome = await db.$transaction(
      async (transaction) => {
        await transaction.$executeRaw`SELECT pg_advisory_xact_lock(${BOOTSTRAP_LOCK_KEY})`;

        if (await hasActiveAdministrator(transaction)) {
          return { kind: "already-initialized" as const };
        }

        const adminRole = await transaction.role.findUnique({
          where: { key: ADMIN_ROLE_KEY },
          select: { id: true, isActive: true },
        });

        if (!adminRole || !adminRole.isActive) {
          return { kind: "admin-role-missing" as const };
        }

        const settings = await getSettings();

        const result = await withTrustedUserCreation(() =>
          auth.api.signUpEmail({
            body: {
              name: parsed.data.name,
              email: parsed.data.email,
              password: parsed.data.password,
            },
            returnHeaders: true,
          }),
        );

        const user = result.response?.user;
        if (!user) throw new Error("Better Auth did not return the new user");

        createdUserId = user.id;

        await transaction.user.update({
          where: { id: user.id },
          data: {
            role: "ADMIN",
            roleId: adminRole.id,
            accountStatus: "ACTIVE",
            emailVerified: true,
          },
        });

        // The Home is created inside the same transaction that assigns the
        // new administrator's role and records the Installation identity: a
        // fresh Installation is never left with an empty `/`, and a retry
        // cannot produce a second Home.
        const home = await createStarterHome(transaction, user.id);

        await transaction.settings.update({
          where: { id: settings.id },
          data: {
            siteName: parsed.data.siteName,
            siteUrl: recordedOrigin,
            homePageId: home.id,
          },
        });

        return {
          kind: "created" as const,
          userId: user.id,
          headers: result.headers,
        };
      },
      { timeout: 20_000 },
    );

    // Everything below is after the commit: a failure here must not delete
    // the administrator the transaction just wrote.
    createdUserId = undefined;

    if (outcome.kind === "already-initialized") {
      return NextResponse.json(
        { error: "This Installation already has an administrator" },
        { status: 409 },
      );
    }

    if (outcome.kind === "admin-role-missing") {
      return NextResponse.json(
        { error: "The administrator role is missing; run the migrations" },
        { status: 500 },
      );
    }

    // The neutral pages the image was built with belong to no Installation.
    // The layout-scoped call replaces the home page and the crawl and
    // discovery files with this Installation's own. Revalidation failing is a
    // cold-cache problem, not a failed Installation: the administrator and the
    // canonical URL are already committed, so do not turn this into a 400 that
    // a retry then answers with 409.
    try {
      revalidateContent("all");
    } catch (revalidationError) {
      console.error("[BOOTSTRAP_REVALIDATE]", revalidationError);
    }

    const response = NextResponse.json({ userId: outcome.userId });
    for (const cookie of outcome.headers.getSetCookie()) {
      response.headers.append("set-cookie", cookie);
    }

    return response;
  } catch (error) {
    // Better Auth committed the user and its session before the transaction
    // above committed the role and the settings. A failure after that point
    // must not leave a half-initialized Installation whose first run can no
    // longer be attempted.
    if (createdUserId) {
      await db.user.delete({ where: { id: createdUserId } }).catch((cleanupError) => {
        // The Installation is now half-initialized and must be inspected by
        // hand; make that visible instead of swallowing it.
        console.error("[BOOTSTRAP_CLEANUP]", cleanupError);
      });
    }

    const message =
      error instanceof Error ? error.message : "Unable to complete the first run";
    console.error("[BOOTSTRAP]", error);
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
