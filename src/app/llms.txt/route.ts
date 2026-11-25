import { absoluteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

export function GET() {
  const body = `# AI Daily

每日自动更新的中文 AI 资讯日报、可追溯模型基准、B 站频道、周报、话题趋势与事件时间线。

## Public JSON API

- Latest daily: ${absoluteUrl("/api/v1/daily/latest.json")}
- Search items: ${absoluteUrl("/api/v1/items.json?q=agent&days=7&limit=20")}
- Category: ${absoluteUrl(`/api/v1/category/${encodeURIComponent("智能体")}.json`)}
- Trends: ${absoluteUrl("/api/v1/trends.json")}
- Events: ${absoluteUrl("/api/v1/events.json")}
- Weekly: ${absoluteUrl("/api/v1/weekly/latest.json")}
- Source health: ${absoluteUrl("/api/v1/source-health.json")}
- GitHub AI star momentum: ${absoluteUrl("/api/v1/github-trends.json")}
- OpenAPI: ${absoluteUrl("/openapi-v1.json")}

## MCP

Read-only Streamable HTTP endpoint: ${absoluteUrl("/api/mcp")}
Tools: get_latest_daily, search_news, get_trends, get_events, get_weekly, get_source_health, get_github_trends.

## Usage

All public endpoints are read-only and require no API key. Preserve source attribution and link to original articles. Model benchmark scores are independent evaluations; missing data is never zero-filled.
`;
  return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=300" } });
}
