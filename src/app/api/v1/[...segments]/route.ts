import { NextResponse } from "next/server";
import { getAllItems, getGithubTrends, getInsights, getLatestReport, getSourceHealth, getReport, getReports, getModels, getLeaderboard, getWatchlist } from "@/lib/data";
import { filterLibraryItems, integerParam, parseNewsQuery, queryLibraryItems, getNewsFacets } from "@/lib/news-query";
import { reportMarkdown } from "@/lib/exports";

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

  if (segments.length === 2 && segments[0] === "daily" && /^(latest|\d{4}-\d{2}-\d{2})\.(json|md)$/.test(segments[1])) {
    const [date, format] = segments[1].split(".");
    const report = date === "latest" ? getLatestReport() : getReport(date);
    if (!report) return json({ ok: false, error: "这期日报不存在" }, 404);
    if (format === "md") return new Response(reportMarkdown(report), { headers: {
      ...cors, "content-type": "text/markdown; charset=utf-8", "cache-control": "public, max-age=300",
      "content-disposition": `attachment; filename="ai-daily-${report.date}.md"`,
    } });
    return json(report);
  }

  if (segments.length === 1 && segments[0] === "reports.json") {
    const limit = integerParam(url.searchParams.get("limit"), 30, 1, 100);
    const offset = integerParam(url.searchParams.get("offset"), 0, 0, 100_000);
    if (limit === null || offset === null) return json({ ok: false, error: "分页参数无效" }, 400);
    const reports = getReports();
    const page = reports.slice(offset, offset + limit);
    return json({ total: reports.length, count: page.length, offset, limit, hasMore: offset + page.length < reports.length, reports: page });
  }
  if (segments.length === 1 && segments[0] === "facets.json") return json(getNewsFacets(getAllItems(60)));
  if (segments.length === 1 && segments[0] === "models.json") return json({ models: getModels(), watchlist: getWatchlist() });
  if (segments.length === 1 && segments[0] === "leaderboard.json") return json(getLeaderboard());

  if (segments.length === 1 && segments[0] === "items.json") {
    const query = parseNewsQuery(url.searchParams);
    if (!query) return json({ ok: false, error: "limit、days、offset 或 sort 参数无效" }, 400);
    return json({ generatedAt: new Date().toISOString(), ...queryLibraryItems(getAllItems(60), query) });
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
