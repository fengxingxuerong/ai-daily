import test from "node:test";
import assert from "node:assert/strict";
import { buildInsights, weekStart } from "../scripts/lib/intelligence.mjs";
import { mergeSourceHealth } from "../scripts/lib/source-health.mjs";
import { applySourceMinimums } from "../scripts/lib/editorial.mjs";
import { buildGithubTrends } from "../scripts/lib/github-trends.mjs";
import { filterLibraryItems, integerParam } from "../src/lib/news-query.ts";

function item(id, overrides = {}) {
  return {
    id,
    title: `资讯 ${id}`,
    summary: "用于测试的资讯摘要。",
    source: "rss",
    sourceName: "测试媒体",
    url: `https://example.com/${id}`,
    publishedAt: "2026-11-25T08:00:00.000Z",
    tags: ["Agent"],
    category: "智能体",
    importance: 80,
    ...overrides,
  };
}

function report(date, items) {
  return { date, items };
}

test("周起始日固定为周一", () => {
  assert.equal(weekStart("2026-11-26"), "2026-11-23");
  assert.equal(weekStart("2026-11-23"), "2026-11-23");
  assert.equal(weekStart("2026-11-29"), "2026-11-23");
});

test("周报按原文链接去重，趋势按周期对比，事件跨日合并", () => {
  const shared = item("shared", { title: "同一模型发布", tags: ["模型", "发布"], importance: 90 });
  const insights = buildInsights([
    report("2026-11-24", [shared]),
    report("2026-11-25", [{ ...shared, title: "同一模型发布：后续更新", tags: ["模型", "进展"], importance: 92 }, item("agent", { tags: ["Agent"], source: "bilibili", sourceName: "B 站热榜" })]),
  ], "2026-11-25T12:00:00.000Z");

  assert.equal(insights.weekly[0].itemCount, 2);
  assert.equal(insights.weekly[0].topItems.filter((entry) => entry.url === shared.url).length, 1);
  assert.ok(insights.trends.some((trend) => trend.topic === "模型" && trend.count === 2));
  const merged = insights.events.find((event) => event.items.some((entry) => entry.id === "shared"));
  assert.equal(merged.items.length, 2);
  assert.equal(merged.sourceCount, 1);
  assert.equal(merged.evidence.length, 2);
  assert.equal(merged.context.updateCount, 2);
  assert.equal(merged.judgment.level, "single-source");
  assert.ok(merged.impact.length > 0);
  assert.ok(merged.nextSignal.length > 0);
});

test("源健康合并保留历史成功率并累计连续失败", () => {
  const first = mergeSourceHealth({ sources: [] }, [
    { id: "rss", name: "RSS", status: "healthy", fetched: 5, relevantCount: 4, durationMs: 100 },
  ], "2026-11-25T08:00:00.000Z");
  const failed = mergeSourceHealth(first, [
    { id: "rss", name: "RSS", status: "failed", fetched: 0, relevantCount: 0, durationMs: 200, error: "timeout" },
    { id: "off", name: "可选源", status: "healthy", fetched: 1, relevantCount: 1, durationMs: 50 },
  ], "2026-11-25T09:00:00.000Z");
  const rss = failed.sources.find((source) => source.id === "rss");
  assert.equal(rss.consecutiveFailures, 1);
  assert.equal(rss.totalAttempts, 2);
  assert.equal(rss.totalSuccesses, 1);
  assert.equal(rss.successRate, 0.5);
  assert.equal(rss.lastSuccessAt, "2026-11-25T08:00:00.000Z");

  const inactive = mergeSourceHealth(failed, [], "2026-11-25T10:00:00.000Z");
  assert.ok(inactive.sources.every((source) => source.active === false));
});

test("B 站最小配额会替换最低优先级非 B 站条目且不超上限", () => {
  const selected = [item("a", { importance: 90 }), item("b", { importance: 80 }), item("c", { importance: 70 })];
  const bilibili = item("bili", { source: "bilibili", sourceName: "B 站热榜", importance: 55 });
  const result = applySourceMinimums(selected, [...selected, bilibili], 3, { bilibili: 1 });
  assert.equal(result.length, 3);
  assert.equal(result.filter((entry) => entry.source === "bilibili").length, 1);
  assert.ok(!result.some((entry) => entry.id === "c"));
});

test("GitHub Star 增速只使用精确快照差值，不估算", () => {
  const t0 = "2026-11-19T00:00:00.000Z";
  const t1 = "2026-11-20T00:00:00.000Z";
  const t6 = "2026-11-25T00:00:00.000Z";
  const t7 = "2026-11-26T00:00:00.000Z";
  const repo = (stars, starsToday = null) => [{
    url: "https://github.com/example/agent",
    sourceName: "GitHub 新项目",
    repo: { fullName: "example/agent", stars, starsToday, description: "Agent", language: "TypeScript", createdAt: null, pushedAt: null },
  }];
  const first = buildGithubTrends({ repos: [] }, repo(100, 12), t0);
  assert.equal(first.repos[0].change24h, null);
  assert.equal(first.repos[0].starsToday, 12);
  const second = buildGithubTrends(first, repo(112, 9), t1);
  assert.equal(second.repos[0].change24h, 12);
  const sixth = buildGithubTrends(second, repo(130, 15), t6);
  const week = buildGithubTrends(sixth, repo(150, 20), t7);
  assert.equal(week.repos[0].change24h, 20);
  assert.equal(week.repos[0].change7d, 50);
});

test("公开查询支持全文、来源、分类、天数与上限", () => {
  const now = Date.parse("2026-11-26T12:00:00.000Z");
  const items = [
    { ...item("a"), date: "2026-11-26", key: "2026-11-26:a" },
    { ...item("b", { title: "OpenAI 新模型", category: "模型发布", tags: ["OpenAI"] }), date: "2026-11-20", key: "2026-11-20:b" },
  ];
  assert.equal(filterLibraryItems(items, { q: "openai", now }).length, 1);
  assert.equal(filterLibraryItems(items, { category: "模型发布", now }).length, 1);
  assert.equal(filterLibraryItems(items, { days: 2, now }).length, 1);
  assert.equal(filterLibraryItems(items, { limit: 1, now }).length, 1);
  assert.equal(integerParam("999", 10, 1, 200), 200);
  assert.equal(integerParam("bad", 10, 1, 200), null);
});
