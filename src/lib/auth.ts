import "server-only";

import { betterAuth } from "better-auth";
import { customSession } from "better-auth/plugins";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { db } from "@/lib/db";
import {
  deleteUserAvatarObjects,
  reportOwnedFileCleanupFailures,
} from "@/modules/media/server/owned-file";
import { sendPasswordResetEmail } from "@/modules/users/server/emails";
import { isTrustedUserCreation } from "@/shared/lib/user-creation-guard";

export const auth = betterAuth({
  database: prismaAdapter(db, {
    provider: "postgresql",
  }),
  emailAndPassword: {
    enabled: true,
    autoSignIn: true,
    sendResetPassword: async ({ user, url }) => {
      await sendPasswordResetEmail(user.email, url);
    },
  },
  databaseHooks: {
    user: {
      create: {
        // Public sign-up is closed. Only the invitation acceptance and the
        // first run call `auth.api.signUpEmail` inside
        // `withTrustedUserCreation`; every other caller reaches this hook
        // without the flag and the user is not created. `disableSignUp` is
        // deliberately not set: Better Auth applies it to every caller,
        // including those two server-side flows.
        before: async (_user, _context) => (isTrustedUserCreation() ? undefined : false),
        after: async (_user, _context) => {},
      },
      delete: {
        // The avatar's objects are removed through the driver recorded on it
        // before the user row goes. A failure leaves the stored-file record
        // unowned for the audit, rather than losing where the bytes are.
        before: async (user) => {
          reportOwnedFileCleanupFailures(
            { userId: user.id },
            await deleteUserAvatarObjects(user.id),
          );
        },
      },
    },
    session: {
      create: {
        before: async (session, _context) => {
          const user = await db.user.findUnique({
            where: { id: session.userId },
            select: { accountStatus: true },
          });

          return user?.accountStatus === "ACTIVE";
        },
      },
    },
  },
  account: {
    // `Account.issuer` is required by the Prisma schema, but Better Auth's
    // account schema does not know it. Declaring it here with a default is
    // what makes the adapter write it when `linkAccount` creates the row;
    // without it sign-up fails on a fresh database (see the disposable-build
    // spike, "Incidental findings").
    additionalFields: {
      issuer: {
        type: "string",
        required: true,
        defaultValue: () => "local:credential",
      },
    },
  },
  plugins: [
    customSession(async ({ user, session: _session }) => {
      const dbUser = await db.user.findUniqueOrThrow({
        where: {
          id: user.id,
        },
      });
      return {
        ...user,
        role: dbUser.role,
        imageUrl: dbUser.imageUrl!,
      };
    }),
  ],
  advanced: {
    skipTrailingSlashes: true,
  },
});
