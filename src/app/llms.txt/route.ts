import { buildLlmsTxt } from "@/lib/llms";

/**
 * `llms.txt` is generated from the Installation's settings and published
 * content on every request, so a publish or an identity edit is visible on the
 * next fetch with no rebuild and no cache purge. A crawler may keep a copy but
 * has to revalidate it.
 */
export const dynamic = "force-dynamic";

export async function GET() {
  const body = await buildLlmsTxt();

  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=0, must-revalidate",
    },
  });
}
