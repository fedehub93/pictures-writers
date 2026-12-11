import { buildLlmsFullTxt } from "@/lib/llms";

/**
 * `llms-full.txt` is generated from the Installation's settings and published
 * content on every request, so a publish is visible on the next fetch with no
 * rebuild and no cache purge. A crawler may keep a copy but has to revalidate
 * it.
 */
export const dynamic = "force-dynamic";

export async function GET() {
  const body = await buildLlmsFullTxt();

  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=0, must-revalidate",
    },
  });
}
