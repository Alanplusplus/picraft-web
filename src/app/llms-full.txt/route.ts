import { buildLlmsFullTxt } from "@/lib/llms-txt";

/** Like /llms.txt, a static file built with the site; it carries the full text of the free tools and guides. */
export const revalidate = 3600;

export function GET() {
  return new Response(buildLlmsFullTxt(), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
