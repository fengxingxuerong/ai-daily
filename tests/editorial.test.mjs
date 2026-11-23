import test from "node:test";
import assert from "node:assert/strict";
import { applyQuotas, applyReliabilityCaps, bigramSimilarity, collapseEvents, sameEvent } from "../scripts/lib/editorial.mjs";

function item(overrides) {
  return {
    id: "x",
    title: "",
    summary: "",
    source: "rss",
    sourceName: "TechCrunch AI",
    category: "行业动态",
    importance: 60,
    tags: [],
    alsoReportedBy: [],
    ...overrides,
  };
}

test("bigramSimilarity：完全相同为 1，无交集为 0", () => {
  assert.equal(bigramSimilarity("Claude Ship", "Claude Ship"), 1);
  assert.equal(bigramSimilarity("a", "b"), 0);
  assert.equal(bigramSimilarity("", "任意标题"), 0);
});

test("sameEvent：同一公司同一产品的两篇报道算同一事件", () => {
  const a = item({ title: "Anthropic 推出 Claude Ship 代码审查智能体", summary: "允许智能体审查并批准变更" });
  const b = item({ title: "Anthropic 的 Claude Ship 让智能体审查并批准代码", summary: "目标是缓解评审瓶颈" });
  assert.equal(sameEvent(a, b), true);
});

test("sameEvent：同公司不同主题不算同一事件", () => {
  const a = item({ title: "谷歌把 Drive 数据接入搜索 AI 模式", summary: "个人数据进入搜索" });
  const b = item({ title: "谷歌发布 Gemini 4 Carbon", summary: "新模型上线" });
  assert.equal(sameEvent(a, b), false);
});

test("sameEvent：完全无关的两条不合并", () => {
  const a = item({ title: "OpenAI 发布 GPT-6 系列", summary: "模型能力提升" });
  const b = item({ title: "台积电上调资本支出", summary: "扩产先进制程" });
  assert.equal(sameEvent(a, b), false);
});

test("collapseEvents：社交源与媒体同事件时保留媒体，社交源记入 alsoReportedBy", () => {
  const media = item({ id: "m", title: "Claude Ship 让智能体审查代码", sourceName: "The Verge AI", importance: 80 });
  const social = item({ id: "s", title: "Claude Ship 让智能体审查代码", source: "bilibili", sourceName: "B 站热榜", importance: 90 });

  const merged = collapseEvents([media, social]);

  assert.equal(merged.length, 1);
  assert.equal(merged[0].sourceName, "The Verge AI");
  assert.deepEqual(merged[0].alsoReportedBy, ["B 站热榜"]);
  assert.equal(merged[0].importance, 92, "取较高分再 +2，上限 100");
});

test("collapseEvents：媒体先到、社交后到时同样保留媒体", () => {
  const social = item({ id: "s", title: "同一件事", source: "weibo", sourceName: "微博热搜", importance: 70 });
  const media = item({ id: "m", title: "同一件事", sourceName: "TechCrunch AI", importance: 60 });

  const merged = collapseEvents([social, media]);

  assert.equal(merged.length, 1);
  assert.equal(merged[0].sourceName, "TechCrunch AI");
  assert.equal(merged[0].importance, 72);
});

test("collapseEvents：importance 不会超过 100", () => {
  const a = item({ id: "a", title: "同一个标题", importance: 100 });
  const b = item({ id: "b", title: "同一个标题", sourceName: "量子位", importance: 100 });
  const merged = collapseEvents([a, b]);
  assert.equal(merged[0].importance, 100);
});

test("applyReliabilityCaps：只有社交来源的条目降级并标记待核实", () => {
  const [result] = applyReliabilityCaps([
    item({ source: "weibo", sourceName: "微博热搜", importance: 95, tags: ["热搜"], editorNote: "" }),
  ]);

  assert.equal(result.unverified, true);
  assert.equal(result.importance, 65);
  assert.ok(result.tags.includes("待核实"));
  assert.ok(result.editorNote.length >= 6, "会自动补一条待核实说明");
});

test("applyReliabilityCaps：有媒体佐证的社交条目不降级", () => {
  const [result] = applyReliabilityCaps([
    item({ source: "bilibili", sourceName: "B 站热榜", importance: 90, alsoReportedBy: ["TechCrunch AI"] }),
  ]);

  assert.equal(result.unverified, undefined);
  assert.equal(result.importance, 90);
});

test("applyReliabilityCaps：输出按 importance 降序", () => {
  const sorted = applyReliabilityCaps([
    item({ id: "low", importance: 40 }),
    item({ id: "high", importance: 90 }),
    item({ id: "mid", importance: 60 }),
  ]);
  assert.deepEqual(sorted.map((entry) => entry.id), ["high", "mid", "low"]);
});

test("applyQuotas：单来源超上限时先按配额截断，再用 overflow 补到 max", () => {
  const items = Array.from({ length: 30 }, (_, index) =>
    item({ id: `h${index}`, title: `头条 ${index}`, sourceName: "Hacker News", importance: 90 - index }),
  );

  const picked = applyQuotas(items, 24);

  assert.equal(picked.length, 24, "8 条配额先入选，剩余 22 条从 overflow 补到上限 24");
  assert.equal(picked.filter((entry) => entry.sourceName === "Hacker News").length, 24);
  assert.deepEqual(
    picked.slice(0, 8).map((entry) => entry.id),
    ["h0", "h1", "h2", "h3", "h4", "h5", "h6", "h7"],
    "配额内的条目保持原顺序",
  );
});

test("applyQuotas：结果不超过 max", () => {
  const items = Array.from({ length: 30 }, (_, index) => item({ id: `g${index}`, sourceName: "GitHub 新项目" }));
  assert.equal(applyQuotas(items, 10).length, 10);
});

test("applyQuotas：总量不足下限时全收，不报错", () => {
  const items = [item({ id: "a" }), item({ id: "b" })];
  assert.equal(applyQuotas(items, 24).length, 2);
});

test("applyQuotas：空输入返回空数组", () => {
  assert.deepEqual(applyQuotas([], 24), []);
});
