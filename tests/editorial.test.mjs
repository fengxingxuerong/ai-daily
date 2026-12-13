import test from "node:test";
import assert from "node:assert/strict";
import { applyQuotas, applyReliabilityCaps, bigramSimilarity, collapseEvents, sameEvent, selectCandidatePool, selectFallbackItems } from "../scripts/lib/editorial.mjs";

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

test("applyQuotas：单来源超上限时先按配额截断，补齐阶段受软上限约束", () => {
  const items = Array.from({ length: 30 }, (_, index) =>
    item({ id: `h${index}`, title: `头条 ${index}`, sourceName: "Hacker News", importance: 90 - index }),
  );

  const picked = applyQuotas(items, 24);

  // HN 配额 8；补齐阶段分类上限是 6 的 2 倍 = 12，所以最多补到 12 条，不会吃满 24。
  assert.equal(picked.length, 12);
  assert.equal(picked.filter((entry) => entry.sourceName === "Hacker News").length, 12);
  assert.deepEqual(
    picked.slice(0, 8).map((entry) => entry.id),
    ["h0", "h1", "h2", "h3", "h4", "h5", "h6", "h7"],
    "配额内的条目保持原顺序",
  );
});

test("applyQuotas：GitHub 两个榜单在初选阶段合计不超过平台族上限", () => {
  const items = [
    ...Array.from({ length: 8 }, (_, index) =>
      item({ id: `t${index}`, title: `热榜 ${index}`, source: "github", sourceName: "GitHub 热榜", category: "智能体", importance: 90 - index }),
    ),
    ...Array.from({ length: 8 }, (_, index) =>
      item({ id: `n${index}`, title: `新项目 ${index}`, source: "github", sourceName: "GitHub 新项目", category: "开源项目", importance: 70 - index }),
    ),
  ];

  const picked = applyQuotas(items, 24);

  assert.equal(picked.length, 16, "候选不足 18 条时补齐可以突破族上限");
  assert.equal(
    picked.filter((entry) => entry.source === "github" && entry.importance >= 78).length,
    8,
    "初选阶段按族上限只放 8 条 GitHub",
  );
});

test("applyQuotas：补齐后仍按影响度降序", () => {
  const items = [
    item({ id: "a", title: "A", sourceName: "源甲", category: "行业动态", importance: 90 }),
    item({ id: "b", title: "B", sourceName: "源乙", category: "行业动态", importance: 80 }),
    item({ id: "c", title: "C", sourceName: "源丙", category: "行业动态", importance: 70 }),
    item({ id: "d", title: "D", sourceName: "源丁", category: "行业动态", importance: 60 }),
    item({ id: "e", title: "E", sourceName: "源戊", category: "行业动态", importance: 50 }),
    item({ id: "f", title: "F", sourceName: "源己", category: "行业动态", importance: 40 }),
    item({ id: "g", title: "G", sourceName: "源庚", category: "行业动态", importance: 95 }),
  ];

  const picked = applyQuotas(items, 24);
  const scores = picked.map((entry) => entry.importance);
  assert.deepEqual(scores, [...scores].sort((x, y) => y - x));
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

test("selectFallbackItems：GitHub 热度碾压时仍守平台族上限，不退化成 GitHub 榜单", () => {
  // 复现 2026-12-11/12 降级日报：按热度直切前 18 时 16 条 GitHub，
  // HN/arXiv/中文媒体抓取健康却一条不剩。配额选稿后 GitHub 合计 ≤8。
  const candidates = [
    ...Array.from({ length: 30 }, (_, index) =>
      item({ id: `g${index}`, source: "github", sourceName: index % 2 ? "GitHub 热榜" : "GitHub 新项目", category: "开源项目", rankScore: 100 - index }),
    ),
    ...Array.from({ length: 10 }, (_, index) =>
      item({ id: `h${index}`, source: "hackernews", sourceName: "Hacker News", category: "行业动态", rankScore: 60 - index }),
    ),
    ...Array.from({ length: 8 }, (_, index) =>
      item({ id: `a${index}`, source: "arxiv", sourceName: "arXiv", category: "研究论文", rankScore: 55 - index }),
    ),
    ...Array.from({ length: 5 }, (_, index) =>
      item({ id: `b${index}`, source: "bilibili", sourceName: "B 站热榜", category: "产品应用", rankScore: 50 - index }),
    ),
    ...Array.from({ length: 6 }, (_, index) =>
      item({ id: `q${index}`, source: "rss", sourceName: "量子位", category: "模型发布", rankScore: 58 - index }),
    ),
  ];

  const picked = selectFallbackItems(candidates, 24);

  assert.equal(picked.length, 18);
  assert.ok(picked.filter((entry) => entry.source === "github").length <= 8, "GitHub 两榜合计不超过族上限 8");
  assert.ok(picked.filter((entry) => entry.source === "bilibili").length >= 2, "B 站最小配额 2");
  assert.ok(new Set(picked.map((entry) => entry.source)).size >= 4, "至少覆盖 4 个来源族");
});

test("selectCandidatePool：heat=0 的来源靠保底进池，不被热度碾出 top60", () => {
  // 2026-12-13 实测：GitHub/HN/B 站热度分碾压，arXiv/RSS 最佳条目
  // 排名 65-123，直切 top60 时整类来源进不了池、配额形同虚设。
  const ranked = [
    ...Array.from({ length: 80 }, (_, i) =>
      item({ id: `g${i}`, source: "github", sourceName: "GitHub 新项目", rankScore: 90 - i * 0.1 }),
    ),
    ...Array.from({ length: 10 }, (_, i) =>
      item({ id: `a${i}`, source: "arxiv", sourceName: "arXiv", rankScore: 50 - i }),
    ),
    ...Array.from({ length: 6 }, (_, i) =>
      item({ id: `q${i}`, source: "rss", sourceName: "量子位", rankScore: 48 - i }),
    ),
  ].sort((x, y) => y.rankScore - x.rankScore);

  const pool = selectCandidatePool(ranked, 60);
  assert.equal(pool.length, 60);
  assert.equal(pool.filter((entry) => entry.sourceName === "arXiv").length, 3, "arXiv 保底 3 条");
  assert.equal(pool.filter((entry) => entry.sourceName === "量子位").length, 3, "量子位保底 3 条");
  const scores = pool.map((entry) => entry.rankScore);
  assert.deepEqual(scores, [...scores].sort((x, y) => y - x), "池内仍按 rankScore 降序");
  assert.equal(selectCandidatePool(ranked.slice(0, 5), 60).length, 5, "总量不足时全收");
});
