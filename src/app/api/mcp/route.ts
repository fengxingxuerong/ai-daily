import { NextResponse } from "next/server";
import { getAllItems, getGithubTrends, getInsights, getLatestReport, getSourceHealth } from "@/lib/data";
import { filterLibraryItems } from "@/lib/news-query";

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
      },
      additionalProperties: false,
    },
  },
  { name: "get_trends", description: "读取最近七天话题趋势", inputSchema: { type: "object", properties: {}, additionalProperties: false } },
  { name: "get_events", description: "读取事件证据、影响与下一信号", inputSchema: { type: "object", properties: {}, additionalProperties: false } },
  { name: "get_weekly", description: "读取最新每周简报", inputSchema: { type: "object", properties: {}, additionalProperties: false } },
  { name: "get_source_health", description: "读取资讯渠道健康状态", inputSchema: { type: "object", properties: {}, additionalProperties: false } },
  { name: "get_github_trends", description: "读取 GitHub AI 项目总 Star 与精确增速", inputSchema: { type: "object", properties: {}, additionalProperties: false } },
];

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
  if (name === "search_news") {
    const limit = Number.isInteger(args.limit) ? Math.min(50, Math.max(1, Number(args.limit))) : 20;
    const days = Number.isInteger(args.days) ? Math.min(30, Math.max(0, Number(args.days))) : 7;
    return filterLibraryItems(getAllItems(60), {
      q: typeof args.q === "string" ? args.q.slice(0, 100) : "",
      source: typeof args.source === "string" ? args.source.slice(0, 80) : "",
      category: typeof args.category === "string" ? args.category.slice(0, 80) : "",
      days,
      limit,
    });
  }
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
