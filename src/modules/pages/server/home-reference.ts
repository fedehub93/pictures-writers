import "server-only";

import type { Prisma } from "@/generated/prisma";

/**
 * Whether the root is the Page the Installation serves at `/`.
 *
 * The Home identity lives in the Installation settings, never in the slug, so
 * every lifecycle guard asks the same question. Accepting a transaction client
 * keeps the check inside the caller's transaction, where it is needed to decide
 * a delete or an unpublish consistently.
 */
export async function isHomePageRoot(
  client: Pick<Prisma.TransactionClient, "settings">,
  rootId: string,
): Promise<boolean> {
  const home = await client.settings.findFirst({
    where: { homePageId: rootId },
    select: { id: true },
  });

  return home !== null;
}
