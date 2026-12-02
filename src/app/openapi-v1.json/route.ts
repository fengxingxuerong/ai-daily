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
    properties: { total: { type: "integer" }, count: { type: "integer" }, offset: { type: "integer" }, limit: { type: "integer" }, hasMore: { type: "boolean" }, nextOffset: { type: ["integer", "null"] }, items: { type: "array", items: item } },
  };
  return NextResponse.json({
    openapi: "3.1.0",
    info: { title: "AI Daily Public API", version: "1.1.0", description: "AI 日报只读公开数据接口，无需认证。查询覆盖最近 60 期归档；关键词以逗号分隔、忽略大小写，include 匹配任一词，exclude 排除任一词。days 按北京时间自然日计算，0 表示不限天数。" },
    servers: [{ url: "/" }],
    paths: {
      "/api/v1/daily/latest.json": { get: { summary: "最新日报", responses: { "200": { description: "日报对象" } } } },
      "/api/v1/daily/{date}.json": { get: { summary: "按日期读取历史日报", parameters: [{ name: "date", in: "path", required: true, schema: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$" } }], responses: { "200": { description: "日报对象" }, "404": { description: "该期不存在" } } } },
      "/api/v1/daily/{date}.md": { get: { summary: "下载 Markdown 摘要，保留来源、编辑判断与勘误", parameters: [{ name: "date", in: "path", required: true, schema: { type: "string", description: "YYYY-MM-DD 或 latest" } }], responses: { "200": { description: "Markdown 文件", content: { "text/markdown": { schema: { type: "string" } } } }, "404": { description: "该期不存在" } } } },
      "/api/v1/reports.json": { get: { summary: "历史日报目录", parameters: [{ name: "offset", in: "query", schema: { type: "integer", minimum: 0, maximum: 100000 } }, { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100 } }], responses: { "200": { description: "分页目录，含 total、count、offset、limit、hasMore、reports" }, "400": { description: "分页参数无效" } } } },
      "/api/v1/facets.json": { get: { summary: "分类、来源与标签及条数", responses: { "200": { description: "categories、sources、tags，每项含 name 与 count" } } } },
      "/api/v1/models.json": { get: { summary: "可追溯模型成绩与待评测型号", responses: { "200": { description: "models 与 watchlist，基准保留来源、日期和评测模式" } } } },
      "/api/v1/leaderboard.json": { get: { summary: "独立评测榜单与权重", responses: { "200": { description: "各维度榜单与计算口径" } } } },
      "/api/v1/items.json": {
        get: {
          summary: "搜索与筛选资讯",
          parameters: [
            { name: "q", in: "query", schema: { type: "string", maxLength: 100 } },
            { name: "source", in: "query", schema: { type: "string", maxLength: 80 } },
            { name: "category", in: "query", schema: { type: "string", maxLength: 80 } },
            { name: "days", in: "query", schema: { type: "integer", minimum: 0, maximum: 30 } },
            { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 200 } },
            { name: "offset", in: "query", schema: { type: "integer", minimum: 0, maximum: 100000 } },
            { name: "sort", in: "query", schema: { type: "string", enum: ["newest", "importance"], default: "newest" } },
            { name: "include", in: "query", schema: { type: "string", maxLength: 300 }, description: "最多 20 个逗号分隔关键词，匹配任一词" },
            { name: "exclude", in: "query", schema: { type: "string", maxLength: 300 }, description: "最多 20 个逗号分隔关键词，命中任一词即排除" },
          ],
          responses: { "200": { description: "可分页资讯列表", content: { "application/json": { schema: list } } }, "400": { description: "数字或排序参数无效" } },
        },
      },
      "/api/v1/category/{category}.json": { get: { summary: "按分类读取", parameters: [{ name: "category", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "分类资讯" } } } },
      "/api/v1/trends.json": { get: { summary: "话题趋势", responses: { "200": { description: "趋势列表" } } } },
      "/api/v1/events.json": { get: { summary: "事件时间线", responses: { "200": { description: "事件列表" } } } },
      "/api/v1/weekly/latest.json": { get: { summary: "最新周报", responses: { "200": { description: "周报对象" } } } },
      "/api/v1/source-health.json": { get: { summary: "来源健康", responses: { "200": { description: "渠道状态" } } } },
      "/api/v1/github-trends.json": { get: { summary: "GitHub AI Star 增速", responses: { "200": { description: "项目快照与精确增速" } } } },
      "/feeds/items.xml": { get: { summary: "逐条资讯 RSS 2.0，筛选参数同 items.json", responses: { "200": { description: "RSS XML", content: { "application/rss+xml": { schema: { type: "string" } } } }, "400": { description: "筛选参数无效" } } } },
      "/feeds/items.json": { get: { summary: "JSON Feed 1.1，筛选参数同 items.json", responses: { "200": { description: "JSON Feed", content: { "application/feed+json": { schema: { type: "object" } } } }, "400": { description: "筛选参数无效" } } } },
      "/feeds.opml": { get: { summary: "全部订阅源 OPML 2.0 目录", responses: { "200": { description: "OPML 文件" } } } },
    },
  }, { headers: { "cache-control": "public, max-age=300", "access-control-allow-origin": "*" } });
}
