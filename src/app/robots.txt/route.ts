import { getSettings } from "@/data/settings";
import { readRobotsConfig, renderRobotsFile } from "@/shared/lib/robots";

/**
 * `robots.txt` is generated from the Installation's crawl settings on every
 * request. It is a Route Handler rather than the `robots.ts` metadata route so
 * the validated extra block can be appended verbatim: the metadata serializer
 * only emits a structured rule object and cannot carry raw lines.
 *
 * This route is deliberately dynamic. The crawl rules are editable from the
 * backoffice, and a saved change is served on the next request with no rebuild
 * and no cache purge.
 */
export const dynamic = "force-dynamic";

export async function GET() {
  const { siteUrl, robots } = await getSettings();
  const body = renderRobotsFile(readRobotsConfig(robots), siteUrl);

  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      // Crawlers must see a change on their next fetch; intermediaries may keep
      // a copy but have to revalidate it.
      "Cache-Control": "public, max-age=0, must-revalidate",
    },
  });
}
