import { absoluteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

export function GET() {
  const body = `# AI Daily

每日自动更新的中文 AI 资讯日报、可追溯模型基准、B 站频道、周报、话题趋势与事件时间线。

## Public JSON API

- Latest daily: ${absoluteUrl("/api/v1/daily/latest.json")}
- Search items: ${absoluteUrl("/api/v1/items.json?q=agent&days=7&limit=20")}
- Paginated archive: ${absoluteUrl("/api/v1/reports.json?limit=30&offset=0")}
- Historical daily: /api/v1/daily/{YYYY-MM-DD}.json
- Daily Markdown: ${absoluteUrl("/api/v1/daily/latest.md")}
- Categories, sources, tags: ${absoluteUrl("/api/v1/facets.json")}
- Models and watchlist: ${absoluteUrl("/api/v1/models.json")}
- Independent leaderboard: ${absoluteUrl("/api/v1/leaderboard.json")}
- Category: ${absoluteUrl(`/api/v1/category/${encodeURIComponent("智能体")}.json`)}
- Trends: ${absoluteUrl("/api/v1/trends.json")}
- Events: ${absoluteUrl("/api/v1/events.json")}
- Weekly: ${absoluteUrl("/api/v1/weekly/latest.json")}
- Source health: ${absoluteUrl("/api/v1/source-health.json")}
- GitHub AI star momentum: ${absoluteUrl("/api/v1/github-trends.json")}
- OpenAPI: ${absoluteUrl("/openapi-v1.json")}

## MCP

Read-only Streamable HTTP endpoint: ${absoluteUrl("/api/mcp")}
Tools: get_latest_daily, get_daily, list_reports, search_news, search_news_page, get_facets, get_models, get_leaderboard, get_trends, get_events, get_weekly, get_source_health, get_github_trends.

## Subscriptions

- Builder: ${absoluteUrl("/subscribe")}
- Per-issue RSS: ${absoluteUrl("/feed.xml")}
- Per-item RSS: ${absoluteUrl("/feeds/items.xml")}
- JSON Feed 1.1: ${absoluteUrl("/feeds/items.json")}
- OPML: ${absoluteUrl("/feeds.opml")}

Item queries accept q, source, category, days (0-30), include and exclude (comma-separated, max 20 keywords), sort (newest or importance), limit (1-200) and offset. Queries cover the latest 60 reports. days uses Asia/Shanghai calendar dates; 0 means no day filter. search_news returns an array for compatibility; search_news_page returns total, hasMore and nextOffset.

## Usage

All public endpoints are read-only and require no API key. Preserve source attribution and link to original articles. Model benchmark scores are independent evaluations; missing data is never zero-filled.
`;
  return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=300" } });
}
