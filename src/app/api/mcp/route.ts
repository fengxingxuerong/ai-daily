import { NextResponse } from "next/server";
import { getAllItems, getGithubTrends, getInsights, getLatestReport, getSourceHealth, getReport, getReports, getModels, getLeaderboard, getWatchlist } from "@/lib/data";
import { parseNewsQuery, queryLibraryItems, getNewsFacets, integerParam } from "@/lib/news-query";

export const dynamic = "force-dynamic";

const cors = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type, mcp-session-id",
};

const tools = [
  { name: "get_latest_daily", description: "读取最新一期 AI 日报", inputSchema: { type: "object", properties: {}, additionalProperties: false } },
  {
    name: "search_news",
    description: "全文搜索并筛选 AI 资讯",
    inputSchema: {
      type: "object",
      properties: {
        q: { type: "string", maxLength: 100 },
        source: { type: "string", maxLength: 80 },
        category: { type: "string", maxLength: 80 },
        days: { type: "integer", minimum: 0, maximum: 30 },
        limit: { type: "integer", minimum: 1, maximum: 50 },
        include: { type: "string", maxLength: 300, description: "逗号分隔，匹配任一关键词" },
        exclude: { type: "string", maxLength: 300, description: "逗号分隔，排除命中词" },
        sort: { type: "string", enum: ["newest", "importance"] },
        offset: { type: "integer", minimum: 0, maximum: 100000 },
      },
      additionalProperties: false,
    },
  },
  { name: "get_trends", description: "读取最近七天话题趋势", inputSchema: { type: "object", properties: {}, additionalProperties: false } },
  { name: "get_events", description: "读取事件证据、影响与下一信号", inputSchema: { type: "object", properties: {}, additionalProperties: false } },
  { name: "get_weekly", description: "读取最新每周简报", inputSchema: { type: "object", properties: {}, additionalProperties: false } },
  { name: "get_source_health", description: "读取资讯渠道健康状态", inputSchema: { type: "object", properties: {}, additionalProperties: false } },
  { name: "get_github_trends", description: "读取 GitHub AI 项目总 Star 与精确增速", inputSchema: { type: "object", properties: {}, additionalProperties: false } },
  { name: "get_daily", description: "按日期读取日报；不传日期时读取最新一期", inputSchema: { type: "object", properties: { date: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$" } }, additionalProperties: false } },
  { name: "list_reports", description: "分页读取历史日报目录", inputSchema: { type: "object", properties: { limit: { type: "integer", minimum: 1, maximum: 100 }, offset: { type: "integer", minimum: 0, maximum: 100000 } }, additionalProperties: false } },
  { name: "get_facets", description: "读取可用分类、来源和标签及条数", inputSchema: { type: "object", properties: {}, additionalProperties: false } },
  { name: "get_models", description: "读取带来源的模型成绩与待评测型号；缺项不补零", inputSchema: { type: "object", properties: {}, additionalProperties: false } },
  { name: "get_leaderboard", description: "读取独立评测榜单、维度与权重", inputSchema: { type: "object", properties: {}, additionalProperties: false } },
];

tools.push({ ...tools.find((tool) => tool.name === "search_news")!, name: "search_news_page", description: "分页搜索资讯，返回 total、hasMore 与 nextOffset；默认不限天数" });

function rpc(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { ...cors, "cache-control": "no-store" } });
}

function textResult(data: unknown) {
  return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }], isError: false };
}

function callTool(name: string, args: Record<string, unknown>) {
  if (name === "get_latest_daily") {
    const report = getLatestReport();
    if (!report) throw new Error("日报尚未生成");
    return report;
  }
  if (name === "search_news" || name === "search_news_page") {
    const params = new URLSearchParams({ limit: "20", days: name === "search_news" ? "7" : "0" });
    for (const [key, value] of Object.entries(args)) {
      if (typeof value !== "string" && typeof value !== "number") throw new Error("查询参数必须是字符串或数字");
      params.set(key, String(value));
    }
    const query = parseNewsQuery(params);
    if (!query) throw new Error("查询参数无效");
    query.limit = Math.min(query.limit || 20, 50);
    const result = queryLibraryItems(getAllItems(60), query);
    return name === "search_news" ? result.items : result;
  }
  if (name === "get_daily") {
    if (args.date !== undefined && (typeof args.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(args.date))) throw new Error("日期格式应为 YYYY-MM-DD");
    const report = typeof args.date === "string" ? getReport(args.date) : getLatestReport();
    if (!report) throw new Error("这期日报不存在");
    return report;
  }
  if (name === "list_reports") {
    const limit = integerParam(args.limit === undefined ? null : String(args.limit), 30, 1, 100);
    const offset = integerParam(args.offset === undefined ? null : String(args.offset), 0, 0, 100000);
    if (limit === null || offset === null) throw new Error("分页参数无效");
    const reports = getReports();
    return { total: reports.length, count: reports.slice(offset, offset + limit).length, offset, limit, hasMore: offset + limit < reports.length, reports: reports.slice(offset, offset + limit) };
  }
  if (name === "get_facets") return getNewsFacets(getAllItems(60));
  if (name === "get_models") return { models: getModels(), watchlist: getWatchlist() };
  if (name === "get_leaderboard") return getLeaderboard();
  if (name === "get_trends") return getInsights().trends;
  if (name === "get_events") return getInsights().events;
  if (name === "get_weekly") {
    const weekly = getInsights().weekly[0];
    if (!weekly) throw new Error("周报尚未生成");
    return weekly;
  }
  if (name === "get_source_health") return getSourceHealth();
  if (name === "get_github_trends") return getGithubTrends();
  throw new Error("未知工具");
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: cors });
}

export function GET() {
  return rpc({ ok: true, name: "ai-daily-mcp", transport: "streamable-http", tools: tools.map((tool) => tool.name) });
}

export async function POST(request: Request) {
  let payload: { jsonrpc?: unknown; id?: unknown; method?: unknown; params?: unknown };
  try {
    payload = await request.json();
  } catch {
    return rpc({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }, 400);
  }
  if (!payload || payload.jsonrpc !== "2.0" || typeof payload.method !== "string") {
    return rpc({ jsonrpc: "2.0", id: payload?.id ?? null, error: { code: -32600, message: "Invalid Request" } }, 400);
  }
  if (payload.id === undefined) return new Response(null, { status: 202, headers: cors });

  const id = payload.id;
  const params = payload.params && typeof payload.params === "object" ? payload.params as Record<string, unknown> : {};
  try {
    if (payload.method === "initialize") {
      return rpc({ jsonrpc: "2.0", id, result: {
        protocolVersion: typeof params.protocolVersion === "string" ? params.protocolVersion : "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: "ai-daily", version: "1.0.0" },
      } });
    }
    if (payload.method === "ping") return rpc({ jsonrpc: "2.0", id, result: {} });
    if (payload.method === "tools/list") return rpc({ jsonrpc: "2.0", id, result: { tools } });
    if (payload.method === "resources/list") return rpc({ jsonrpc: "2.0", id, result: { resources: [] } });
    if (payload.method === "prompts/list") return rpc({ jsonrpc: "2.0", id, result: { prompts: [] } });
    if (payload.method === "tools/call") {
      if (typeof params.name !== "string") return rpc({ jsonrpc: "2.0", id, error: { code: -32602, message: "Tool name is required" } });
      const args = params.arguments && typeof params.arguments === "object" ? params.arguments as Record<string, unknown> : {};
      return rpc({ jsonrpc: "2.0", id, result: textResult(callTool(params.name, args)) });
    }
    return rpc({ jsonrpc: "2.0", id, error: { code: -32601, message: "Method not found" } });
  } catch (error) {
    return rpc({ jsonrpc: "2.0", id, result: { content: [{ type: "text", text: error instanceof Error ? error.message : "Tool failed" }], isError: true } });
  }
}
