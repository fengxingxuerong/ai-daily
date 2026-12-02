import { getAllItems } from "@/lib/data";
import { getNewsFacets } from "@/lib/news-query";
import { buildOpml } from "@/lib/exports";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";

export function GET() {
  return new Response(buildOpml(getNewsFacets(getAllItems(60)).categories.map((category) => category.name), SITE_URL), {
    headers: { "content-type": "text/x-opml; charset=utf-8", "content-disposition": 'attachment; filename="ai-daily-feeds.opml"',
      "cache-control": "public, max-age=300", "access-control-allow-origin": "*" },
  });
}
