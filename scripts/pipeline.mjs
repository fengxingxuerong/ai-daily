import fs from "node:fs";
import path from "node:path";
import {
  AI_TERMS,
  CATEGORIES,
  ROOT,
  clamp,
  canonicalUrl,
  dedupeItems,
  filePath,
  formatDateCN,
  guessCategory,
  hashId,
  isAIRelevant,
  mapLimit,
  matchedTerms,
  nowISO,
  readJSON,
  round,
  todayShanghai,
  truncate,
  weekdayShanghai,
  writeJSON,
} from "./lib/utils.mjs";
import { collectAll } from "./lib/sources.mjs";
import { chatJSON, hasLLM, llmLabel } from "./lib/llm.mjs";
import { SummaryItemSchema } from "./lib/schemas.mjs";
import {
  DIMENSIONS,
  SCORE_KEYS,
  buildBoards,
  computeOverall,
  defaultInsight,
  withOverall,
} from "./lib/leaderboard.mjs";

const args = process.argv.slice(2);
const flags = new Set(args);
const dryRun = flags.has("--dry-run");
const forceModels = flags.has("--models");
const dateArg = args.find((arg) => arg.startsWith("--date="))?.split("=")[1];
const date = dateArg && /^\d{4}-\d{2}-\d{2}$/.test(dateArg) ? dateArg : todayShanghai();
const startedAt = Date.now();

const config = readJSON(filePath("data/config.json"), {
  weights: { frontend: 0.12, backend: 0.13, coding: 0.18, reasoning: 0.18, longContext: 0.1, chinese: 0.1, toolUse: 0.1, value: 0.09 },
  maxScoreDeltaPerUpdate: 3,
  maxModelsPerUpdate: 5,
  maxReportItems: 24,
  modelsUpdateWeekday: 0,
});
const modelsDoc = readJSON(filePath("data/models.json"), { models: [] });
const meta = readJSON(filePath("data/meta.json"), {});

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

const ENTITY_TERMS = [
  "英伟达",
  "黄仁勋",
  "nvidia",
  "openai",
  "anthropic",
  "claude",
  "chatgpt",
  "gpt",
  "gemini",
  "google",
  "谷歌",
  "deepseek",
  "qwen",
  "通义",
  "千问",
  "kimi",
  "月之暗面",
  "智谱",
  "glm",
  "grok",
  "xai",
  "mistral",
  "llama",
  "meta",
  "微软",
  "microsoft",
  "苹果",
  "apple",
  "华为",
  "字节",
  "豆包",
  "百度",
  "文心",
  "腾讯",
  "阿里",
  "sora",
  "midjourney",
  "github",
  "hugging face",
  "英特尔",
  "intel",
  "amd",
  "台积电",
  "tsmc",
  "特斯拉",
  "tesla",
];

function bigramSimilarity(a, b) {
  const normalize = (text) => String(text).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
  const left = normalize(a);
  const right = normalize(b);
  if (left.length < 2 || right.length < 2) return 0;
  const grams = new Set();
  for (let index = 0; index < left.length - 1; index += 1) grams.add(left.slice(index, index + 2));
  let hits = 0;
  for (let index = 0; index < right.length - 1; index += 1) {
    if (grams.has(right.slice(index, index + 2))) hits += 1;
  }
  return hits / Math.max(grams.size, right.length - 1);
}

function entitiesOf(text) {
  const haystack = String(text).toLowerCase();
  return new Set(ENTITY_TERMS.filter((term) => haystack.includes(term)));
}

function sameEvent(a, b) {
  const entitiesA = entitiesOf(`${a.title} ${a.summary}`);
  const entitiesB = entitiesOf(`${b.title} ${b.summary}`);
  const shared = [...entitiesA].filter((entity) => entitiesB.has(entity));
  const similarity = bigramSimilarity(a.title, b.title);
  if (shared.length >= 2) return shared.length >= 3 || similarity >= 0.12;
  return similarity >= 0.55;
}

const SOCIAL_SOURCE_NAMES = new Set(["B 站热榜", "B 站搜索", "微博热搜", "知乎热榜"]);

/**
 * 同一事件经常被 B 站、微博、外媒分别报道。只在最终列表里合并一次，
 * 优先保留可核实的媒体/官方来源，社交视频只作为旁证。
 */
function collapseEvents(items) {
  const kept = [];
  for (const item of items) {
    const duplicate = kept.find((existing) => sameEvent(existing, item));
    if (duplicate) {
      const duplicateIsSocial = SOCIAL_SOURCE_NAMES.has(duplicate.sourceName);
      const itemIsSocial = SOCIAL_SOURCE_NAMES.has(item.sourceName);
      const base = duplicateIsSocial && !itemIsSocial ? { ...item } : duplicate;
      const names = new Set([...(duplicate.alsoReportedBy || []), duplicate.sourceName, item.sourceName]);
      names.delete(base.sourceName);
      if (names.size) base.alsoReportedBy = [...names].slice(0, 4);
      base.importance = Math.min(100, Math.max(duplicate.importance, item.importance) + 2);
      if (base !== duplicate) {
        kept[kept.indexOf(duplicate)] = base;
      }
      continue;
    }
    kept.push({ ...item });
  }
  return kept;
}

/**
 * 只有 B 站 / 微博等 UGC 来源、没有媒体或官方佐证的条目，降级并标记「待核实」。
 * 它们可以留在信息流里，但不应该支配今天的 headline。
 */
function applyReliabilityCaps(items) {
  for (const item of items) {
    const others = item.alsoReportedBy || [];
    const socialOnly =
      SOCIAL_SOURCE_NAMES.has(item.sourceName) &&
      others.every((name) => SOCIAL_SOURCE_NAMES.has(name) || name.startsWith("X ·"));
    if (socialOnly) {
      item.importance = Math.min(item.importance, 65);
      item.unverified = true;
      item.tags = [...new Set([...item.tags, "待核实"])].slice(0, 5);
      if (!item.editorNote || item.editorNote.length < 6) {
        item.editorNote = "仅社交平台来源，关键细节待核实";
      }
    }
  }
  return items.sort((a, b) => b.importance - a.importance);
}

const SOURCE_CAPS = {
  "GitHub 新项目": 7,
  "Hacker News": 8,
  "B 站热榜": 4,
  "B 站搜索": 4,
  "微博热搜": 3,
  arXiv: 4,
  量子位: 3,
  机器之心: 3,
  "36 氪": 3,
  "InfoQ 中文": 2,
  OpenAI: 3,
  "Google DeepMind": 3,
  "TechCrunch AI": 4,
  "The Verge AI": 4,
};

const CATEGORY_CAPS = {
  开源项目: 9,
  行业动态: 6,
  产品应用: 6,
  模型发布: 5,
  研究论文: 4,
  教程观点: 2,
  硬件算力: 2,
};

function applyQuotas(items, max) {
  const sourceCount = {};
  const categoryCount = {};
  const selected = [];
  const overflow = [];

  for (const item of items) {
    const sourceUsed = sourceCount[item.sourceName] || 0;
    const categoryUsed = categoryCount[item.category] || 0;
    if (sourceUsed < (SOURCE_CAPS[item.sourceName] ?? 4) && categoryUsed < (CATEGORY_CAPS[item.category] ?? 5)) {
      selected.push(item);
      sourceCount[item.sourceName] = sourceUsed + 1;
      categoryCount[item.category] = categoryUsed + 1;
    } else {
      overflow.push(item);
    }
  }

  if (selected.length < Math.min(18, max)) {
    for (const item of overflow) {
      if (selected.length >= max) break;
      selected.push(item);
    }
  }

  return selected.slice(0, max);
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
4. category 只能是：${CATEGORIES.join("、")} 之一。
5. tags 2-4 个短词，不要带 #。
6. importance 0-100，按「对 AI 从业者的实际影响」打分，不要全部给高分。
7. editorNote 一句 14-24 字点评，指出看点或局限，不要口号。
8. 必须原样使用候选的 id，不得编造 id。
9. 同一事件只保留信息量最大的一条（同一公司人事、同一发布的多篇报道算同一事件）；同一来源在本批最多选 4 条，开源项目最多选 6 条。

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
  const selected = applyQuotas(capped, config.maxReportItems || 24);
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
  const picked = candidates.slice(0, Math.min(18, config.maxReportItems || 24));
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

function loadRecentNews(days = 8) {
  const dir = filePath("data/reports");
  if (!fs.existsSync(dir)) return [];
  const files = fs
    .readdirSync(dir)
    .filter((file) => /^\d{4}-\d{2}-\d{2}\.json$/.test(file))
    .sort()
    .slice(-days);
  const news = [];
  for (const file of files) {
    const report = readJSON(path.join(dir, file), null);
    if (!report?.items) continue;
    for (const item of report.items) {
      news.push({
        title: item.title,
        summary: item.summary,
        url: item.url,
        source: item.sourceName,
        date: report.date,
        unverified: Boolean(item.unverified),
      });
    }
  }
  return news.slice(0, 60);
}

async function updateModels() {
  // 只用可核实的条目作为评分证据；B 站/微博等社交来源仅作线索，不推动分数。
  const recent = loadRecentNews(8).filter((item) => !item.unverified);
  if (!recent.length) {
    console.log("[models] 没有可用的近期资讯，跳过评分更新");
    return { applied: [], insight: "" };
  }
  const allowedUrls = new Set(recent.map((item) => canonicalUrl(item.url)));
  const modelSummary = modelsDoc.models.map((model) => ({
    id: model.id,
    name: model.name,
    scores: model.scores,
    price: model.price,
    contextWindow: model.contextWindow,
    openSource: Boolean(model.openSource),
  }));

  const prompt = `今天是 ${date}。你在维护一个 AI 大模型能力榜，分数 0-100，维度：
frontend（前端）、backend（后端）、coding（代码）、reasoning（推理）、longContext（长上下文）、chinese（中文）、toolUse（工具调用）、value（性价比）。

以下是当前评分，以及最近几天的日报条目。请只依据给定资讯，提出有证据的微调。

规则：
1. 最多更新 ${config.maxModelsPerUpdate || 5} 个模型，只改确有新证据的维度，没有证据不要动。
2. 每个维度单次最多变动 ±${config.maxScoreDeltaPerUpdate || 3} 分，脚本会强制截断。
3. evidence 必须原样复制给定资讯中的 url，至少 1 条；使用不存在的 url 会导致整条更新被丢弃。
4. reason 不超过 50 字，写清依据（发布、评测、开源等），不要空话。
5. 不要新增模型，不要删除模型。

输出 JSON：
{"updates":[{"id":"模型id","scores":{"frontend":92,"coding":91},"reason":"依据...","evidence":["https://..."]}],"insight":"一句本周模型格局观察，不超过 60 字"}

当前评分：
${JSON.stringify(modelSummary)}

最近资讯：
${JSON.stringify(recent.map((item) => ({ title: item.title, summary: item.summary, url: item.url, source: item.source, date: item.date })))}`;

  let json;
  try {
    json = await chatJSON({
      system: "你是模型能力榜的主编，谨慎、重证据，拒绝没有依据的分数波动。你只输出合法 JSON。",
      user: prompt,
      maxTokens: 5000,
      temperature: 0.15,
      label: "models",
    });
  } catch (error) {
    console.error(`[models] 评分更新失败：${error.message}`);
    return { applied: [], insight: "" };
  }

  const updates = Array.isArray(json.updates) ? json.updates : [];
  const byId = new Map(modelsDoc.models.map((model) => [model.id, model]));
  const applied = [];
  const historyPath = filePath("data/models-history.json");
  const historyDoc = readJSON(historyPath, { entries: [] });

  for (const update of updates.slice(0, config.maxModelsPerUpdate || 5)) {
    if (!update || typeof update.id !== "string") continue;
    const model = byId.get(update.id);
    if (!model) {
      console.warn(`[models] 忽略未知模型 ${update.id}`);
      continue;
    }
    const evidence = (Array.isArray(update.evidence) ? update.evidence : [])
      .map((url) => canonicalUrl(String(url)))
      .filter((url) => allowedUrls.has(url));
    if (!evidence.length) {
      console.warn(`[models] ${model.name} 的更新缺少有效证据，已丢弃`);
      continue;
    }
    const overallBefore = computeOverall(model.scores, config.weights);
    const changes = {};
    for (const [key, rawValue] of Object.entries(update.scores || {})) {
      if (!SCORE_KEYS.includes(key)) continue;
      const current = Number(model.scores[key]) || 0;
      const proposed = Number(rawValue);
      if (!Number.isFinite(proposed)) continue;
      const next = Math.round(clamp(proposed, current - (config.maxScoreDeltaPerUpdate || 3), current + (config.maxScoreDeltaPerUpdate || 3)));
      if (next === current) continue;
      changes[key] = { from: current, to: next };
      model.scores[key] = next;
    }
    if (!Object.keys(changes).length) continue;
    const overallAfter = computeOverall(model.scores, config.weights);
    model.updatedAt = date;
    model.trend = round(overallAfter - overallBefore, 1);
    model.confidence = "live";
    applied.push({ model: model.name, changes, reason: truncate(String(update.reason || ""), 120) });
    historyDoc.entries.push({
      date,
      modelId: model.id,
      name: model.name,
      changes,
      reason: truncate(String(update.reason || ""), 200),
      evidence,
      overallBefore,
      overallAfter,
    });
    console.log(`[models] ${model.name}: ${Object.entries(changes).map(([key, value]) => `${key} ${value.from}→${value.to}`).join(", ")}`);
  }

  if (applied.length) {
    modelsDoc.updatedAt = date;
    historyDoc.entries = historyDoc.entries.slice(-300);
    writeJSON(filePath("data/models.json"), modelsDoc);
    writeJSON(historyPath, historyDoc);
  } else {
    console.log("[models] 本轮没有满足证据要求的调整");
  }

  return { applied, insight: truncate(String(json.insight || ""), 120) };
}

async function main() {
  console.log(`\n=== AI 日报流水线 · ${date} ===`);
  console.log(`[env] 编辑模型：${llmLabel()}${dryRun ? " · DRY RUN" : ""}`);

  const { items: rawItems, errors } = await collectAll();
  for (const error of errors) console.warn(`[fetch] ${error.source} 失败：${error.message}`);

  const deduped = dedupeItems(rawItems.filter((item) => item.title && item.url));
  const relevant = deduped.filter((item) => item.source !== "bilibili" || isAIRelevant(item.title, item.excerpt));
  const ranked = rankCandidates(relevant);
  const candidates = ranked.slice(0, 60);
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
    report = buildFallbackReport({ candidates, fetched: rawItems.length, error: "未配置 LLM_API_KEY" });
  }

  if (!dryRun) {
    writeJSON(filePath("data/reports", `${date}.json`), report);
    updateReportIndex(report);
  }
  console.log(`[report] ${report.items.length} 条 · ${report.generatedBy} · ${truncate(report.headline, 40)}`);
  console.log(`[top] ${report.items.slice(0, 5).map((item) => item.title).join(" | ")}`);

  const weekly = forceModels || weekdayShanghai() === Number(config.modelsUpdateWeekday ?? 0);
  let modelResult = { applied: [], insight: "" };
  if (weekly && hasLLM() && !dryRun) {
    modelResult = await updateModels();
  } else if (weekly && dryRun) {
    console.log("[models] DRY RUN 跳过评分更新");
  }

  const models = withOverall(modelsDoc.models, config.weights);
  const existingLeaderboard = readJSON(filePath("data/leaderboard.json"), {});
  const insight = modelResult.insight || existingLeaderboard.insight || defaultInsight(models);
  const leaderboard = {
    generatedAt: nowISO(),
    modelsUpdatedAt: modelsDoc.updatedAt,
    weights: config.weights,
    dimensions: DIMENSIONS,
    boards: buildBoards(models),
    insight,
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
      generatedBy: report.generatedBy,
    },
    lastModelsUpdate: modelResult.applied.length ? date : meta.lastModelsUpdate || modelsDoc.updatedAt,
  };
  if (!dryRun) writeJSON(filePath("data/meta.json"), nextMeta);

  console.log(`[models] 综合第一 ${models[0]?.name} ${models[0]?.overall} · 本周调整 ${modelResult.applied.length} 个模型`);
  console.log(`[done] ${((Date.now() - startedAt) / 1000).toFixed(1)}s`);
  if (dryRun) console.log("[dry-run] 未写入任何文件\n");
  else console.log(`[write] data/reports/${date}.json · data/leaderboard.json\n`);
}

main().catch((error) => {
  console.error(`\n[fatal] ${error.stack || error.message}\n`);
  process.exitCode = 1;
});
