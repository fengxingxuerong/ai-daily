import { getAllItems } from "@/lib/data";
import { parseNewsQuery, queryLibraryItems } from "@/lib/news-query";
import { buildItemRss, buildJsonFeed } from "@/lib/exports";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ format: string }> }) {
  const { format } = await params;
  if (!["items.xml", "items.json"].includes(format)) return new Response("订阅格式不存在", { status: 404 });
  const url = new URL(request.url);
  const query = parseNewsQuery(url.searchParams);
  if (!query) return new Response("筛选参数无效", { status: 400 });
  const items = queryLibraryItems(getAllItems(60), query).items;
  const self = `${SITE_URL}/feeds/${format}${url.search}`;
  const isJson = format === "items.json";
  return new Response(isJson ? JSON.stringify(buildJsonFeed(items, SITE_URL, self)) : buildItemRss(items, SITE_URL, self), {
    headers: { "content-type": `${isJson ? "application/feed+json" : "application/rss+xml"}; charset=utf-8`,
      "cache-control": "public, max-age=300, stale-while-revalidate=600", "access-control-allow-origin": "*" },
  });
}
