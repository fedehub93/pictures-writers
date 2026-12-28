import type { Metadata } from "next";
import type { Data } from "@puckeditor/core";

import { getHomePage } from "@/modules/pages/server/queries";
import { PuckRender } from "@/puck/render-config";

import { getHomeMetadata } from "./_components/seo/home-metadata";

export const revalidate = 86400;

/**
 * The front page's metadata comes from its own live Home, falling back to the
 * Installation's head metadata. The canonical is always `/`, so the Home's
 * internal slug never becomes a competing URL (ADR-0052).
 */
export async function generateMetadata(): Promise<Metadata | null> {
  return await getHomeMetadata();
}

/**
 * A live Home whose document was never saved still renders an editorial page:
 * an empty document shows the header and footer, not another customer's Home.
 */
const EMPTY_HOME_DOCUMENT: Data = { root: {}, content: [] };

/**
 * The Installation's front page.
 *
 * When a Home Page is assigned, `/` renders its live Puck document. While none
 * is assigned — or the assigned Page has no live version — the fallback is the
 * empty document with the header and footer, never a 404 and never a Home the
 * platform shipped: the hard-coded legacy Home was removed with the brand
 * (installation-image, ticket 11), so an Installation without a Home shows an
 * empty editorial page until an administrator assigns one. The internal slug
 * is never a public URL; the normal page route refuses to serve it.
 */
const HomePage = async () => {
  const home = await getHomePage();

  return <PuckRender initialData={home?.puckData ?? EMPTY_HOME_DOCUMENT} />;
};

export default HomePage;
