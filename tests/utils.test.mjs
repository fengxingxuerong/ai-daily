import test from "node:test";
import assert from "node:assert/strict";
import {
  canonicalUrl,
  clamp,
  dedupeItems,
  guessCategory,
  decodeEntities,
  hashId,
  isAIRelevant,
  isValidDateKey,
  matchedTerms,
  isFreebie,
  normalizeTitle,
  round,
  titleSimilarity,
  todayShanghai,
  truncate,
  weekdayShanghai,
} from "../scripts/lib/utils.mjs";

test("canonicalUrl：去掉 utm、锚点与尾部斜杠", () => {
  assert.equal(canonicalUrl("https://example.com/post/?utm_source=x&utm_medium=y#top"), "https://example.com/post");
  assert.equal(canonicalUrl("https://example.com/"), "https://example.com/");
  assert.equal(canonicalUrl("https://example.com/a/b/?spm_id_from=333"), "https://example.com/a/b");
});

test("canonicalUrl：非法输入原样返回，不抛错", () => {
  assert.equal(canonicalUrl("不是链接"), "不是链接");
  assert.equal(canonicalUrl(""), "");
});

test("hashId：同一输入稳定输出 12 位", () => {
  const first = hashId("https://example.com/a");
  assert.equal(first, hashId("https://example.com/a"));
  assert.equal(first.length, 12);
  assert.notEqual(first, hashId("https://example.com/b"));
});

test("clamp 与 round 的边界", () => {
  assert.equal(clamp(5, 0, 10), 5);
  assert.equal(clamp(-3, 0, 10), 0);
  assert.equal(clamp(99, 0, 10), 10);
  assert.equal(round(91.26, 1), 91.3);
  assert.equal(round(91.24, 1), 91.2);
  assert.equal(round(2.005, 2), 2.01);
});

test("truncate：超长时截断并补省略号，不超字数", () => {
  assert.equal(truncate("abc", 10), "abc");
  const cut = truncate("一二三四五六七八九十", 6);
  assert.equal(cut.length, 6);
  assert.ok(cut.endsWith("…"));
});

test("normalizeTitle 与 titleSimilarity", () => {
  assert.equal(normalizeTitle("  Claude   Ship ！ "), "claude ship");
  assert.equal(titleSimilarity("Claude Ship 发布", "Claude Ship 发布"), 1);
  assert.ok(titleSimilarity("Claude Ship", "Claude Ship 发布") > 0.5);
  assert.equal(titleSimilarity("", "任意"), 0);
});

test("dedupeItems：同 URL 只留一条，并归一化 URL", () => {
  const items = dedupeItems([
    { title: "A", url: "https://example.com/a?utm_source=x", publishedAt: "2026-11-24T00:00:00Z", heat: 1 },
    { title: "B", url: "https://example.com/a", publishedAt: "2026-11-24T00:00:00Z", heat: 2 },
  ]);
  assert.equal(items.length, 1);
  assert.equal(items[0].url, "https://example.com/a");
});

test("dedupeItems：近似标题且时间接近时合并，保留热度高的", () => {
  const items = dedupeItems([
    { title: "Claude Ship 让智能体审查代码", url: "https://a.com/1", publishedAt: "2026-11-24T00:00:00Z", heat: 10 },
    { title: "Claude Ship 让智能体审查代码！", url: "https://b.com/2", publishedAt: "2026-11-24T06:00:00Z", heat: 99 },
  ]);
  assert.equal(items.length, 1);
  assert.equal(items[0].heat, 99);
  assert.equal(items[0].url, "https://b.com/2");
});

test("dedupeItems：标题近似但相隔多天时不合并", () => {
  const items = dedupeItems([
    { title: "Claude Ship 让智能体审查代码", url: "https://a.com/1", publishedAt: "2026-11-01T00:00:00Z", heat: 10 },
    { title: "Claude Ship 让智能体审查代码！", url: "https://b.com/2", publishedAt: "2026-11-20T00:00:00Z", heat: 99 },
  ]);
  assert.equal(items.length, 2);
});

test("guessCategory：来源优先，其次关键词", () => {
  assert.equal(guessCategory("任意标题", "arxiv"), "研究论文");
  assert.equal(guessCategory("任意标题", "github"), "开源项目");
  assert.equal(guessCategory("英伟达上调 GPU 产能"), "硬件算力");
  assert.equal(guessCategory("某团队发布新 benchmark 评测"), "研究论文");
  assert.equal(guessCategory("一个 2 万星的开源仓库"), "开源项目");
  assert.equal(guessCategory("模型 v2 正式发布上线"), "模型发布");
  assert.equal(guessCategory("手把手教程：如何写 prompt"), "教程观点");
  assert.equal(guessCategory("某公司完成 A 轮融资"), "行业动态");
  assert.equal(guessCategory("一款新的写作工具"), "产品应用");
});

test("guessCategory：智能体与免费资源的判定", () => {
  assert.equal(guessCategory("基于 MCP 的多智能体编排框架"), "智能体");
  assert.equal(guessCategory("Claude Code 新增子 Agent 能力，支持工具调用"), "智能体");
  assert.equal(guessCategory("某厂商开放免费额度，注册送 100 万 token"), "免费资源");
  assert.equal(guessCategory("Permanent Free LLM API (API Keys)"), "免费资源");
  assert.equal(guessCategory("限时免费开放测试"), "免费资源");
});

test("isFreebie：只认强信号，不被普通描述带偏", () => {
  assert.equal(isFreebie("Free LLM API (API Keys)"), true);
  assert.equal(isFreebie("free tier with 1M tokens"), true);
  assert.equal(isFreebie("免费额度 100 万 token"), true);
  assert.equal(isFreebie("free and open source CRM for solopreneurs"), false);
  assert.equal(isFreebie("a free weekend side project"), false);
  assert.equal(isFreebie("开源权重模型发布"), false);
});

test("isAIRelevant：命中术语才算相关", () => {
  assert.equal(isAIRelevant("OpenAI 发布新模型"), true);
  assert.equal(isAIRelevant("OpenAI 发布新模型", "大模型推理"), true);
  assert.equal(isAIRelevant("今天中午吃什么"), false);
});

test("todayShanghai 与 weekdayShanghai 使用 Asia/Shanghai", () => {
  // 2026-11-24 00:30 +08:00 仍是 11-24，对应周二
  const date = new Date("2026-11-23T16:30:00Z");
  assert.equal(todayShanghai(date), "2026-11-24");
  assert.equal(weekdayShanghai(date), 2);
});

test("isAIRelevant：英文术语按词界命中，不被子串误报", () => {
  // 2026-12-13 实测：裸子串时这些全被判 AI 相关，游戏 PV 混入日报
  for (const text of ["available now", "official trailer", "daily vlog", "email me again", "storage dragon", "said the captain"]) {
    assert.equal(isAIRelevant(text), false, text);
  }
  for (const text of ["AI 动画", "GPT-5 发布", "GPT4 发布", "agents 框架", "Qwen3 开源", "RAG 系统", "ai-powered tool"]) {
    assert.equal(isAIRelevant(text), true, text);
  }
  assert.deepEqual(matchedTerms("OpenAI 发布"), ["openai"]);
  assert.deepEqual(matchedTerms(null), []);
});

test("isValidDateKey：形状对但不存在的日期不算", () => {
  assert.equal(isValidDateKey("2026-12-13"), true);
  assert.equal(isValidDateKey("2024-02-29"), true);
  assert.equal(isValidDateKey("2026-02-30"), false);
  assert.equal(isValidDateKey("2026-13-99"), false);
  assert.equal(isValidDateKey("2026-2-3"), false);
  assert.equal(isValidDateKey(""), false);
  assert.equal(isValidDateKey(null), false);
});

test("decodeEntities：越界码点不抛错，正常实体照常解", () => {
  assert.equal(decodeEntities("&#x110000;"), "&#x110000;");
  assert.equal(decodeEntities("&#999999999;"), "&#999999999;");
  assert.equal(decodeEntities("a &amp; b &#65;"), "a & b A");
});

test("truncate：不劈代理对，max<=0 返回空", () => {
  const cut = truncate("😀😀😀😀", 3);
  assert.equal([...cut].length, 3);
  assert.ok(cut.endsWith("…"));
  assert.equal(truncate("abcdef", 0), "");
});
