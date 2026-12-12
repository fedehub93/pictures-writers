import "server-only";

import { db } from "@/shared/lib/db";
import { revalidateContent } from "@/shared/lib/revalidate-content";

import { isHomePageRoot } from "./home-reference";

/**
 * Refresh the public surface of a Page after its publication state changed.
 *
 * The Home is served at `/`, so it needs the layout-scoped front-page refresh;
 * every other Page only lives at its own slug. The Home identity comes from the
 * Installation reference, never from the slug.
 */
export async function revalidatePageContent(
  rootId: string,
  slug: string,
): Promise<void> {
  if (await isHomePageRoot(db, rootId)) {
    revalidateContent("home");
    return;
  }

  revalidateContent("page", slug);
}
