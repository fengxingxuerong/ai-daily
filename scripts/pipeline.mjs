import fs from "node:fs";
import path from "node:path";
import {
  AI_TERMS,
  CATEGORIES,
  ROOT,
  clamp,
  dedupeItems,
  filePath,
  formatDateCN,
  guessCategory,
  hashId,
  isAIRelevant,
  isValidDateKey,
  mapLimit,
  matchedTerms,
  nowISO,
  readJSON,
  round,
  todayShanghai,
  truncate,
  writeJSON,
} from "./lib/utils.mjs";
import { collectAll } from "./lib/sources.mjs";
import { applyQuotas, applyReliabilityCaps, applySourceMinimums, collapseEvents, entitiesOf, selectCandidatePool, selectFallbackItems } from "./lib/editorial.mjs";
import { mergeSourceHealth } from "./lib/source-health.mjs";
import { buildInsights } from "./lib/intelligence.mjs";
import { buildGithubTrends } from "./lib/github-trends.mjs";
import { chatJSON, hasLLM, llmLabel } from "./lib/llm.mjs";
import { SummaryItemSchema } from "./lib/schemas.mjs";
import { DIMENSIONS, buildBoards, defaultInsight, withBenchmarks } from "./lib/leaderboard.mjs";

const args = process.argv.slice(2);
const flags = new Set(args);
const dryRun = flags.has("--dry-run");
const dateArg = args.find((arg) => arg.startsWith("--date="))?.split("=")[1];
// 显式 --date 写错必须当场失败：旧版只验形状，2026-02-30 能真写出
// data/reports/2026-02-30.json 且 check:data 放行；静默回退今天又会
// 覆盖当天日报。没给 --date 才用今天。
if (dateArg !== undefined && !isValidDateKey(dateArg)) {
  console.error(`[fatal] --date=${dateArg} 不是真实存在的日期（应为 YYYY-MM-DD）`);
  process.exit(1);
}
const date = dateArg || todayShanghai();
const startedAt = Date.now();

const config = readJSON(filePath("data/config.json"), {
  weights: { frontend: 0.12, backend: 0.13, coding: 0.18, reasoning: 0.18, longContext: 0.1, chinese: 0.1, toolUse: 0.1, value: 0.09 },
  overallMinCoverage: 1,
  maxReportItems: 24,
});
const modelsDoc = readJSON(filePath("data/models.json"), { models: [] });
const meta = readJSON(filePath("data/meta.json"), {});
const sourceHealth = readJSON(filePath("data/source-health.json"), { sources: [] });
const githubTrends = readJSON(filePath("data/github-trends.json"), { repos: [] });

function rankCandidates(items) {
  const now = Date.now();
  const heats = items.map((item) => Number(item.heat) || 0).sort((a, b) => a - b);
  const p90 = heats[Math.floor(heats.length * 0.9)] || 100;
  return items
    .map((item) => {
      const published = item.publishedAt ? new Date(item.publishedAt).getTime() : NaN;
      const ageHours = Number.isFinite(published) ? Math.max(0, (now - published) / 3_600_000) : 48;
      const recency = clamp(1 - ageHours / (24 * 7), 0, 1);
      const heat = clamp(Math.log10((Number(item.heat) || 0) + 1) / Math.log10(p90 + 10), 0, 1);
      const sourceWeight = {
        bilibili: 0.8,
        hackernews: 1,
        arxiv: 0.65,
        github: 0.9,
        weibo: 0.7,
        rss: 0.95,
        zhihu: 0.75,
        x: 0.9,
      }[item.source] ?? 0.7;
      const relevance = Math.min(matchedTerms(`${item.title} ${item.excerpt}`).length, 5);
      return {
        ...item,
        rankScore: round(recency * 32 + heat * 26 + sourceWeight * 16 + relevance * 4, 2),
      };
    })
    .sort((a, b) => b.rankScore - a.rankScore);
}

function compactCandidate(item) {
  return {
    id: item.id,
    title: truncate(item.title, 120),
    source: item.sourceName,
    time: item.publishedAt ? item.publishedAt.slice(0, 10) : "未知",
    heat: Number(item.heat) || 0,
    excerpt: truncate(item.excerpt, 220),
  };
}

function normalizeSummary(raw) {
  const parsed = SummaryItemSchema.safeParse(raw);
  if (parsed.success) return parsed.data;
  if (!raw || typeof raw !== "object" || typeof raw.id !== "string") return null;
  const title = truncate(String(raw.title || ""), 80);
  const summary = truncate(String(raw.summary || ""), 300);
  if (title.length < 2 || summary.length < 8) return null;
  const category = CATEGORIES.includes(raw.category) ? raw.category : "行业动态";
  const tags = Array.isArray(raw.tags) ? raw.tags.slice(0, 4).map((tag) => truncate(String(tag), 24)) : [];
  return {
    id: raw.id,
    title,
    summary,
    category,
    tags,
    importance: Math.round(clamp(Number(raw.importance) || 60, 0, 100)),
    editorNote: truncate(String(raw.editorNote || ""), 80),
  };
}

function countBySource(items) {
  const counts = {};
  for (const item of items) counts[item.sourceName] = (counts[item.sourceName] || 0) + 1;
  return counts;
}

async function generateReport({ candidates, fetched }) {
  const chunks = [];
  const size = 18;
  for (let index = 0; index < candidates.length; index += size) {
    chunks.push(candidates.slice(index, index + size));
  }

  const results = await mapLimit(chunks, 2, async (chunk, index) => {
    const prompt = `今天是 ${date}（${formatDateCN(date)}）。以下是从 B 站、Hacker News、arXiv、GitHub、微博与 AI 媒体抓取的候选资讯。

请从中挑选最多 8 条最有信息价值的内容，并改写成中文日报条目。要求：
1. 优先：模型/产品发布、能力突破、重要开源项目、有数据支撑的行业变化；忽略标题党、纯观点、重复内容和营销稿。
2. 标题用简洁中文，不超过 32 字；英文标题需翻译；不夸大，不添加原文没有的事实。
3. summary 用 2-3 句中文，50-90 字，保留关键数字、机构与模型名；信息不足时只做保守概括，绝不编造。
4. category 只能是：${CATEGORIES.join("、")} 之一。其中两类的判定：
   - 智能体：Agent 框架/产品、MCP、工具调用、多智能体协作、编码 Agent、Agent 基础设施；
   - 免费资源：免费额度、限时免费、免费 API Key、白嫖清单、开放试用、免费算力；
   其余按字面含义归类，不要为了凑分类把普通模型发布写成智能体。
5. tags 2-4 个短词，不要带 #。
6. importance 0-100，按「对 AI 从业者的实际影响」打分，不要全部给高分。
7. editorNote 一句 14-24 字点评，指出看点或局限，不要口号。
8. 必须原样使用候选的 id，不得编造 id。
9. 同一事件只保留信息量最大的一条（同一公司人事、同一发布的多篇报道算同一事件）；同一来源在本批最多选 4 条，开源项目最多选 6 条。
10. 如果候选里有明确的智能体（Agent / MCP / 编码 Agent）或免费资源（免费 API、免费额度、白嫖清单），至少各选 1 条——这两类是读者的固定关注点。

只输出合法 JSON，不要 Markdown：
{"items":[{"id":"候选id","title":"中文标题","summary":"摘要","category":"模型发布","tags":["标签"],"importance":88,"editorNote":"一句话点评"}]}

候选（第 ${index + 1}/${chunks.length} 批）：
${JSON.stringify(chunk.map(compactCandidate))}`;

    try {
      const json = await chatJSON({
        system: "你是「AI 日报」的中文主编，负责筛选并改写每日 AI 资讯。写作准确、克制、信息密度高。你只输出合法 JSON。",
        user: prompt,
        maxTokens: 7000,
        temperature: 0.25,
        label: `summarize-${index + 1}`,
      });
      const rawItems = Array.isArray(json.items) ? json.items : [];
      return rawItems.map(normalizeSummary).filter(Boolean);
    } catch (error) {
      console.error(`[report] 第 ${index + 1} 批摘要失败：${error.message}`);
      return [];
    }
  });

  const byId = new Map(candidates.map((item) => [item.id, item]));
  const seen = new Set();
  const merged = [];
  for (const items of results) {
    for (const item of items) {
      if (!byId.has(item.id) || seen.has(item.id)) continue;
      seen.add(item.id);
      const source = byId.get(item.id);
      merged.push({
        ...item,
        source: source.source,
        sourceName: source.sourceName,
        url: source.url,
        originalTitle: source.title,
        publishedAt: source.publishedAt,
        heat: source.heat,
        thumbnail: source.thumbnail,
        tags: [...new Set(item.tags)].slice(0, 4),
        importance: Math.round(item.importance),
      });
    }
  }
  merged.sort((a, b) => b.importance - a.importance);
  const collapsed = collapseEvents(merged);
  const capped = applyReliabilityCaps(collapsed);
  const selected = applySourceMinimums(
    applyQuotas(capped, config.maxReportItems || 24),
    capped,
    config.maxReportItems || 24,
    { bilibili: 2 },
  );
  if (!selected.length) throw new Error("LLM 未返回任何有效条目");

  let headline = selected[0].title;
  let overview = `今日共收录 ${selected.length} 条 AI 资讯，覆盖 ${Object.keys(countBySource(selected)).length} 个来源。`;
  let topStoryIds = selected.slice(0, 3).map((item) => item.id);

  try {
    const json = await chatJSON({
      system: "你是「AI 日报」的中文主编。你只输出合法 JSON。",
      user: `以下是今天已选出的 ${selected.length} 条 AI 资讯。请写今日导语。

要求：
1. headline：一句话点出今天的主线，不超过 22 字，具体、有信息量，不要「AI 圈又炸了」这类标题党。
2. overview：3-4 句中文，80-160 字，概括共同趋势、最重要的变化，以及值得警惕的分歧或噪音。
3. topStoryIds：从下面条目中选 2-4 个最值得先读的 id，必须原样使用。
4. 优先选择可核实的来源（官方博客、主流媒体、论文、GitHub 仓库）。标记为「待核实」的 UGC / 社交平台条目不得进入 topStoryIds，也不要把它们写成已证实事实。
5. 如果多个来源对同一事件的时间、数字或职位描述互相矛盾，在 overview 中明确指出分歧，并降低它的权重。
6. 只基于给定信息，不编造事实。

输出 JSON：
{"headline":"...","overview":"...","topStoryIds":["id1","id2"]}

条目：
${JSON.stringify(selected.map((item) => ({ id: item.id, title: item.title, summary: item.summary, source: item.sourceName, category: item.category, importance: item.importance, unverified: item.unverified || false })))}`,
      maxTokens: 3000,
      temperature: 0.35,
      label: "editorial",
    });
    if (typeof json.headline === "string" && json.headline.trim().length >= 2) {
      headline = truncate(json.headline.trim(), 40);
    }
    if (typeof json.overview === "string" && json.overview.trim().length >= 15) {
      overview = truncate(json.overview.trim(), 400);
    }
    if (Array.isArray(json.topStoryIds)) {
      const verifiedIds = new Set(selected.filter((item) => !item.unverified).map((item) => item.id));
      const valid = json.topStoryIds.filter(
        (id) => selected.some((item) => item.id === id) && (verifiedIds.size ? verifiedIds.has(id) : true),
      );
      if (valid.length) topStoryIds = [...new Set(valid)].slice(0, 4);
    }

    const verifiedItems = selected.filter((item) => !item.unverified);
    const verifiedText = verifiedItems.map((item) => `${item.title} ${item.summary}`).join(" ").toLowerCase();
    const unverifiedText = selected
      .filter((item) => item.unverified)
      .map((item) => `${item.title} ${item.summary}`)
      .join(" ")
      .toLowerCase();
    const riskyEntities = [...entitiesOf(headline)].filter(
      (entity) => !verifiedText.includes(entity) && unverifiedText.includes(entity),
    );
    if (riskyEntities.length && verifiedItems.length) {
      console.warn(`[report] headline 依赖未核实实体 ${riskyEntities.join(", ")}，改用可核实头条`);
      headline = truncate(verifiedItems[0].title, 40);
    }
  } catch (error) {
    console.error(`[report] 导语生成失败，使用回退文案：${error.message}`);
  }

  return {
    date,
    generatedAt: nowISO(),
    generatedBy: "llm",
    model: process.env.LLM_MODEL || "unknown",
    headline,
    overview,
    topStoryIds,
    items: selected,
    stats: { fetched, selected: selected.length, sources: countBySource(selected) },
  };
}

function buildFallbackReport({ candidates, fetched, error }) {
  const max = config.maxReportItems || 24;
  // 配额选稿需要 category：候选池只有原始字段，先按标题/摘录猜分类再进配额。
  const categorized = candidates.map((item) => ({
    ...item,
    category: guessCategory(`${item.title} ${item.excerpt}`, item.source),
  }));
  const picked = selectFallbackItems(categorized, max);
  const items = picked.map((item, index) => {
    const text = `${item.title} ${item.excerpt}`;
    const tags = [...new Set(matchedTerms(text))].slice(0, 3);
    return {
      id: item.id,
      title: truncate(item.title, 80),
      originalTitle: item.title,
      summary: truncate(item.excerpt || item.title, 160),
      source: item.source,
      sourceName: item.sourceName,
      url: item.url,
      publishedAt: item.publishedAt,
      tags: tags.length ? tags : [item.sourceName],
      category: guessCategory(text, item.source),
      importance: Math.round(clamp(92 - index * 2.2, 40, 95)),
      heat: item.heat,
      thumbnail: item.thumbnail,
      editorNote: "",
    };
  });
  return {
    date,
    generatedAt: nowISO(),
    generatedBy: "fallback",
    model: "auto-extract",
    headline: items[0]?.title || "今日 AI 速览",
    overview: `编辑模型本次不可用（${truncate(error, 80)}）。以下按热度与时效排序，保留原始标题与摘要，仅作速览；下一期会自动恢复为完整日报。`,
    topStoryIds: items.slice(0, 3).map((item) => item.id),
    items,
    stats: { fetched, selected: items.length, sources: countBySource(items) },
  };
}

function updateReportIndex(report) {
  const indexPath = filePath("data/reports/index.json");
  const current = readJSON(indexPath, []);
  const entry = {
    date: report.date,
    headline: report.headline,
    itemCount: report.items.length,
    generatedAt: report.generatedAt,
    generatedBy: report.generatedBy,
  };
  const next = [entry, ...current.filter((item) => item.date !== report.date)].sort((a, b) => b.date.localeCompare(a.date));
  writeJSON(indexPath, next);
}

async function main() {
  console.log(`\n=== AI 日报流水线 · ${date} ===`);
  console.log(`[env] 编辑模型：${llmLabel()}${dryRun ? " · DRY RUN" : ""}`);

  const { items: rawItems, errors, sourceRuns } = await collectAll();
  for (const error of errors) console.warn(`[fetch] ${error.source} 失败：${error.message}`);

  const deduped = dedupeItems(rawItems.filter((item) => item.title && item.url));
  const relevant = deduped.filter((item) => item.source !== "bilibili" || isAIRelevant(item.title, item.excerpt));
  const ranked = rankCandidates(relevant);
  const candidates = selectCandidatePool(ranked, 60);
  console.log(`[fetch] 原始 ${rawItems.length} 条 · 去重 ${deduped.length} 条 · 入池 ${candidates.length} 条 · 来源错误 ${errors.length} 个`);

  if (!candidates.length) {
    throw new Error("所有数据源都没有返回可用内容，中止本次更新");
  }

  let report;
  if (hasLLM()) {
    try {
      report = await generateReport({ candidates, fetched: rawItems.length });
    } catch (error) {
      console.error(`[report] LLM 生成失败，切换自动摘录：${error.message}`);
      report = buildFallbackReport({ candidates, fetched: rawItems.length, error: error.message });
    }
  } else {
    // hasLLM 同时要求地址与密钥，降级原因要说清到底缺哪个，别误导排查。
    const missing = [!process.env.LLM_BASE_URL && "LLM_BASE_URL", !process.env.LLM_API_KEY && "LLM_API_KEY"].filter(Boolean).join(" / ");
    report = buildFallbackReport({ candidates, fetched: rawItems.length, error: `未配置 ${missing}` });
  }

  if (!dryRun) {
    writeJSON(filePath("data/reports", `${date}.json`), report);
    updateReportIndex(report);
    const reportIndex = readJSON(filePath("data/reports/index.json"), []);
    const reports = reportIndex
      .slice(0, 60)
      .map((entry) => readJSON(filePath("data/reports", `${entry.date}.json`), null))
      .filter(Boolean);
    writeJSON(filePath("data/source-health.json"), mergeSourceHealth(sourceHealth, sourceRuns, nowISO()));
    writeJSON(filePath("data/insights.json"), buildInsights(reports));
    writeJSON(filePath("data/github-trends.json"), buildGithubTrends(githubTrends, rawItems.filter((item) => item.source === "github"), nowISO()));
  }
  console.log(`[report] ${report.items.length} 条 · ${report.generatedBy} · ${truncate(report.headline, 40)}`);
  console.log(`[top] ${report.items.slice(0, 5).map((item) => item.title).join(" | ")}`);

  const models = withBenchmarks(modelsDoc.models, config.weights, config.overallMinCoverage);
  const leaderboard = {
    generatedAt: nowISO(),
    modelsUpdatedAt: modelsDoc.updatedAt,
    weights: config.weights,
    overallMinCoverage: config.overallMinCoverage,
    dimensions: DIMENSIONS,
    boards: buildBoards(models),
    insight: defaultInsight(models),
  };
  if (!dryRun) writeJSON(filePath("data/leaderboard.json"), leaderboard);

  const nextMeta = {
    ...meta,
    lastRunAt: nowISO(),
    lastReportDate: date,
    lastRun: {
      fetched: rawItems.length,
      selected: report.items.length,
      errors: errors.length,
      failedSources: errors.map((error) => error.source),
      generatedBy: report.generatedBy,
    },
    lastModelsUpdate: modelsDoc.updatedAt,
  };
  if (!dryRun) writeJSON(filePath("data/meta.json"), nextMeta);

  console.log(`[models] 基准矩阵 ${models.length} 个模型 · 完整覆盖 ${models.filter((model) => model.overall !== null).length} 个`);
  console.log(`[done] ${((Date.now() - startedAt) / 1000).toFixed(1)}s`);
  if (dryRun) console.log("[dry-run] 未写入任何文件\n");
  else console.log(`[write] data/reports/${date}.json · data/leaderboard.json · data/source-health.json · data/insights.json · data/github-trends.json\n`);
}

main().catch((error) => {
  console.error(`\n[fatal] ${error.stack || error.message}\n`);
  process.exitCode = 1;
});
