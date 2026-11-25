import { NextResponse } from "next/server";
import { getAllItems, getGithubTrends, getInsights, getLatestReport, getSourceHealth } from "@/lib/data";
import { filterLibraryItems, integerParam, textParam } from "@/lib/news-query";

export const dynamic = "force-dynamic";

const cors = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, OPTIONS",
  "access-control-allow-headers": "content-type",
};

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { ...cors, "cache-control": status === 200 ? "public, max-age=300, stale-while-revalidate=600" : "no-store" },
  });
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: cors });
}

export async function GET(request: Request, { params }: { params: Promise<{ segments: string[] }> }) {
  const { segments } = await params;
  const url = new URL(request.url);

  if (segments.length === 2 && segments[0] === "daily" && segments[1] === "latest.json") {
    const report = getLatestReport();
    return report ? json(report) : json({ ok: false, error: "日报尚未生成" }, 404);
  }

  if (segments.length === 1 && segments[0] === "items.json") {
    const limit = integerParam(url.searchParams.get("limit"), 50, 1, 200);
    const days = integerParam(url.searchParams.get("days"), 0, 0, 30);
    if (limit === null || days === null) return json({ ok: false, error: "limit 或 days 参数无效" }, 400);
    const items = filterLibraryItems(getAllItems(60), {
      q: textParam(url.searchParams.get("q"), 100),
      source: textParam(url.searchParams.get("source"), 80),
      category: textParam(url.searchParams.get("category"), 80),
      days: days || undefined,
      limit,
    });
    return json({ generatedAt: new Date().toISOString(), count: items.length, items });
  }

  if (segments.length === 2 && segments[0] === "category" && segments[1].endsWith(".json")) {
    const category = segments[1].slice(0, -5);
    const limit = integerParam(url.searchParams.get("limit"), 50, 1, 200);
    if (!category || limit === null) return json({ ok: false, error: "分类或 limit 参数无效" }, 400);
    const items = filterLibraryItems(getAllItems(60), { category, limit });
    if (!items.length) return json({ ok: false, error: "分类不存在或暂无内容" }, 404);
    return json({ category, count: items.length, items });
  }

  if (segments.length === 1 && segments[0] === "trends.json") {
    const insights = getInsights();
    return json({ generatedAt: insights.generatedAt, trends: insights.trends });
  }

  if (segments.length === 1 && segments[0] === "events.json") {
    const insights = getInsights();
    return json({ generatedAt: insights.generatedAt, events: insights.events });
  }

  if (segments.length === 2 && segments[0] === "weekly" && segments[1] === "latest.json") {
    const weekly = getInsights().weekly[0];
    return weekly ? json(weekly) : json({ ok: false, error: "周报尚未生成" }, 404);
  }

  if (segments.length === 1 && segments[0] === "source-health.json") {
    return json(getSourceHealth());
  }

  if (segments.length === 1 && segments[0] === "github-trends.json") {
    return json(getGithubTrends());
  }

  return json({ ok: false, error: "接口不存在" }, 404);
}
