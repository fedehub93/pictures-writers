import type { Data } from "@puckeditor/core";

import { getHomePage } from "@/modules/pages/server/queries";
import { PuckRender } from "@/puck/render-config";

import { LegacyHome } from "./_components/legacy-home";

export const revalidate = 86400;

/**
 * A live Home whose document was never saved still renders an editorial page:
 * an empty document shows the header and footer, not another customer's Home.
 */
const EMPTY_HOME_DOCUMENT: Data = { root: {}, content: [] };

/**
 * The Installation's front page.
 *
 * When a Home Page is assigned, `/` renders its live Puck document. While none
 * is assigned — or the assigned Page has no live version — the legacy Home is
 * the fallback, so a data problem never turns the front page into a 404
 * (ADR-0052). The internal slug is never a public URL; the normal page route
 * refuses to serve it.
 */
const HomePage = async () => {
  const home = await getHomePage();

  if (home) {
    return <PuckRender initialData={home.puckData ?? EMPTY_HOME_DOCUMENT} />;
  }

  return <LegacyHome />;
};

export default HomePage;
