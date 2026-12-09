import "server-only";

import type { Prisma } from "@/generated/prisma";

import { db } from "@/shared/lib/db";
import { REQUIRED_ADMIN_PERMISSIONS } from "@/modules/roles/constants";

type DbClient = typeof db | Prisma.TransactionClient;

/**
 * Whether an active user holds every management permission. The query uses
 * the same requirement the account policy uses for "the last administrator",
 * so suspending or deactivating the administrator the first run made reopens
 * nothing: the user no longer matches.
 */
export const hasActiveAdministrator = async (
  client: DbClient = db,
): Promise<boolean> => {
  const administrator = await client.user.findFirst({
    where: {
      accountStatus: "ACTIVE",
      roleDefinition: {
        is: {
          isActive: true,
          AND: REQUIRED_ADMIN_PERMISSIONS.map((key) => ({
            permissions: { some: { permission: { key } } },
          })),
        },
      },
    },
    select: { id: true },
  });

  return administrator !== null;
};
