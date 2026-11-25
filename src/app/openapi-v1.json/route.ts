import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export function GET() {
  const item = {
    type: "object",
    properties: {
      date: { type: "string" },
      id: { type: "string" },
      key: { type: "string" },
      title: { type: "string" },
      summary: { type: "string" },
      source: { type: "string" },
      sourceName: { type: "string" },
      url: { type: "string", format: "uri" },
      category: { type: "string" },
      tags: { type: "array", items: { type: "string" } },
      importance: { type: "number" },
    },
  };
  const list = {
    type: "object",
    required: ["count", "items"],
    properties: { count: { type: "integer" }, items: { type: "array", items: item } },
  };
  return NextResponse.json({
    openapi: "3.1.0",
    info: { title: "AI Daily Public API", version: "1.0.0", description: "AI 日报只读公开数据接口，无需认证。" },
    servers: [{ url: "/" }],
    paths: {
      "/api/v1/daily/latest.json": { get: { summary: "最新日报", responses: { "200": { description: "日报对象" } } } },
      "/api/v1/items.json": {
        get: {
          summary: "搜索与筛选资讯",
          parameters: [
            { name: "q", in: "query", schema: { type: "string", maxLength: 100 } },
            { name: "source", in: "query", schema: { type: "string", maxLength: 80 } },
            { name: "category", in: "query", schema: { type: "string", maxLength: 80 } },
            { name: "days", in: "query", schema: { type: "integer", minimum: 0, maximum: 30 } },
            { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 200 } },
          ],
          responses: { "200": { description: "资讯列表", content: { "application/json": { schema: list } } } },
        },
      },
      "/api/v1/category/{category}.json": { get: { summary: "按分类读取", parameters: [{ name: "category", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "分类资讯" } } } },
      "/api/v1/trends.json": { get: { summary: "话题趋势", responses: { "200": { description: "趋势列表" } } } },
      "/api/v1/events.json": { get: { summary: "事件时间线", responses: { "200": { description: "事件列表" } } } },
      "/api/v1/weekly/latest.json": { get: { summary: "最新周报", responses: { "200": { description: "周报对象" } } } },
      "/api/v1/source-health.json": { get: { summary: "来源健康", responses: { "200": { description: "渠道状态" } } } },
      "/api/v1/github-trends.json": { get: { summary: "GitHub AI Star 增速", responses: { "200": { description: "项目快照与精确增速" } } } },
    },
  }, { headers: { "cache-control": "public, max-age=300", "access-control-allow-origin": "*" } });
}
