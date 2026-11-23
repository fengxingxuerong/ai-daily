/**
 * 数据门禁：校验 data/ 下的落盘 JSON 是否自洽。
 * 页面读取是宽松的（坏文件退化成空状态），所以必须在写入之后、构建之前拦一道，
 * 否则一次 LLM 幻觉写坏 id，整站会静默变成空白而没人发现。
 *
 * 用法：
 *   node scripts/check-data.mjs           # 人读输出
 *   node scripts/check-data.mjs --json    # 机器读输出
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { z } from "zod";
import { CATEGORIES, ROOT, readJSON } from "./lib/utils.mjs";
import { DIMENSIONS, SCORE_KEYS, computeOverall, withOverall } from "./lib/leaderboard.mjs";

const SOURCE_KEYS = ["bilibili", "hackernews", "arxiv", "github", "weibo", "zhihu", "x", "rss"];
const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

const timestamp = z.string().refine((value) => !Number.isNaN(Date.parse(value)), "不是可解析的时间");
const httpUrl = z.string().refine((value) => /^https?:\/\/\S+$/i.test(value), "必须是 http(s) 链接");

const ReportItemSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1).max(200),
  originalTitle: z.string().optional(),
  summary: z.string().min(1).max(400),
  source: z.enum(SOURCE_KEYS),
  sourceName: z.string().min(1),
  url: httpUrl,
  publishedAt: z.union([z.string(), z.null()]),
  tags: z.array(z.string()).max(8),
  category: z.enum(CATEGORIES),
  importance: z.number().min(0).max(100),
  heat: z.number().optional(),
  editorNote: z.string().max(200).optional(),
  thumbnail: z.string().nullable().optional(),
  alsoReportedBy: z.array(z.string()).max(8).optional(),
  unverified: z.boolean().optional(),
});

const ReportSchema = z.object({
  date: z.string().regex(DATE_KEY, "日期必须是 YYYY-MM-DD"),
  generatedAt: timestamp,
  generatedBy: z.enum(["llm", "fallback"]),
  model: z.string().min(1),
  headline: z.string().min(2).max(200),
  overview: z.string().min(10),
  topStoryIds: z.array(z.string()),
  items: z.array(ReportItemSchema).min(1),
  stats: z.object({
    fetched: z.number().int().min(0),
    selected: z.number().int().min(0),
    sources: z.record(z.string(), z.number().int().min(0)),
  }),
});

const ReportMetaSchema = z.object({
  date: z.string().regex(DATE_KEY, "日期必须是 YYYY-MM-DD"),
  headline: z.string().min(2),
  itemCount: z.number().int().min(0),
  generatedAt: timestamp,
  generatedBy: z.enum(["llm", "fallback"]),
});

const WeightsSchema = z.record(z.string(), z.number().min(0).max(1));

const ConfigSchema = z.object({
  siteName: z.string().min(1),
  timezone: z.string().min(1),
  weights: WeightsSchema,
  maxScoreDeltaPerUpdate: z.number().int().min(1),
  maxModelsPerUpdate: z.number().int().min(1),
  maxReportItems: z.number().int().min(1),
  modelsUpdateWeekday: z.number().int().min(0).max(6),
});

const ModelSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  vendor: z.string().min(1),
  country: z.string().min(1),
  releaseDate: z.string().min(4),
  contextWindow: z.number().int().positive(),
  price: z.object({ input: z.number().min(0), output: z.number().min(0) }),
  openSource: z.boolean(),
  scores: z.record(z.string(), z.number().min(0).max(100)),
  trend: z.number().optional(),
  strengths: z.array(z.string()).optional(),
  weaknesses: z.array(z.string()).optional(),
  bestFor: z.string().optional(),
  evidence: z.array(z.object({ title: z.string(), url: httpUrl })).optional(),
  updatedAt: z.string().optional(),
  confidence: z.string().optional(),
  overall: z.number().optional(),
});

const ModelsDocSchema = z.object({
  updatedAt: z.string().optional(),
  models: z.array(ModelSchema).min(1),
});

const RowSchema = z.object({
  rank: z.number().int().min(1),
  id: z.string().min(1),
  name: z.string().min(1),
  vendor: z.string().min(1),
  openSource: z.boolean(),
  score: z.number(),
  trend: z.number(),
});

const LeaderboardSchema = z.object({
  generatedAt: timestamp,
  modelsUpdatedAt: z.string(),
  weights: WeightsSchema,
  dimensions: z.array(z.object({ key: z.string(), label: z.string(), desc: z.string() })).min(1),
  boards: z.record(z.string(), z.array(RowSchema)),
  insight: z.string(),
});

const HistoryEntrySchema = z.object({
  date: z.string().regex(DATE_KEY),
  modelId: z.string().min(1),
  name: z.string().min(1),
  changes: z.record(z.string(), z.object({ from: z.number(), to: z.number() })),
  reason: z.string(),
  evidence: z.array(httpUrl).min(1),
  overallBefore: z.number(),
  overallAfter: z.number(),
});

const MetaSchema = z.object({
  lastRunAt: z.union([z.string(), z.null()]),
  lastReportDate: z.union([z.string(), z.null()]),
  lastModelsUpdate: z.union([z.string(), z.null()]),
  lastRun: z
    .object({
      fetched: z.number().int().min(0),
      selected: z.number().int().min(0),
      errors: z.number().int().min(0),
      generatedBy: z.enum(["llm", "fallback"]),
    })
    .optional(),
});

function collectIssues(label, schema, value, problems) {
  const parsed = schema.safeParse(value);
  if (parsed.success) return null;
  for (const issue of parsed.error.issues) {
    const at = issue.path.length ? issue.path.join(".") : "(根)";
    problems.push(`${label} → ${at}: ${issue.message}`);
  }
  return null;
}

/**
 * 校验整个 data 目录。返回 { errors, warnings }：
 * - errors 阻断构建；warnings 只提示，说明「历史快照与当前日报不一致」这类正常现象。
 * 不抛异常，方便被测试和 CI 直接消费。
 */
export function validateDataset(dataDir = path.join(ROOT, "data")) {
  const problems = [];
  const warnings = [];
  const read = (name, fallback) => readJSON(path.join(dataDir, name), fallback);

  const config = read("config.json", null);
  const modelsDoc = read("models.json", null);
  const leaderboard = read("leaderboard.json", null);
  const meta = read("meta.json", null);
  const history = read("models-history.json", null);
  const index = read(path.join("reports", "index.json"), null);

  if (!config) problems.push("config.json: 缺失或不是合法 JSON");
  if (!modelsDoc) problems.push("models.json: 缺失或不是合法 JSON");
  if (!leaderboard) problems.push("leaderboard.json: 缺失或不是合法 JSON");
  if (!meta) problems.push("meta.json: 缺失或不是合法 JSON");
  if (!history) problems.push("models-history.json: 缺失或不是合法 JSON");
  if (!index) problems.push("reports/index.json: 缺失或不是合法 JSON");
  if (problems.length) return { errors: problems, warnings };

  collectIssues("config.json", ConfigSchema, config, problems);
  collectIssues("models.json", ModelsDocSchema, modelsDoc, problems);
  collectIssues("leaderboard.json", LeaderboardSchema, leaderboard, problems);
  collectIssues("meta.json", MetaSchema, meta, problems);
  collectIssues("models-history.json", z.object({ entries: z.array(HistoryEntrySchema) }), history, problems);
  collectIssues("reports/index.json", z.array(ReportMetaSchema), index, problems);

  // —— 权重与模型 ——
  const weightSum = SCORE_KEYS.reduce((sum, key) => sum + (Number(config.weights?.[key]) || 0), 0);
  if (Math.abs(weightSum - 1) > 0.001) problems.push(`config.json → weights: 八维权重和为 ${weightSum.toFixed(3)}，应为 1`);

  const modelIds = new Set();
  for (const model of modelsDoc.models || []) {
    if (modelIds.has(model.id)) problems.push(`models.json → ${model.id}: id 重复`);
    modelIds.add(model.id);
    for (const key of SCORE_KEYS) {
      if (typeof model.scores?.[key] !== "number") problems.push(`models.json → ${model.id}.scores.${key}: 缺少该维度分数`);
    }
  }

  // —— 榜单与模型一致 ——
  const expected = withOverall(modelsDoc.models || [], config.weights);
  for (const dimension of DIMENSIONS) {
    const rows = leaderboard.boards?.[dimension.key];
    if (!Array.isArray(rows)) {
      problems.push(`leaderboard.json → boards.${dimension.key}: 缺失`);
      continue;
    }
    if (rows.length !== expected.length) {
      problems.push(`leaderboard.json → boards.${dimension.key}: ${rows.length} 行，模型数 ${expected.length}`);
      continue;
    }
    rows.forEach((row, position) => {
      if (row.rank !== position + 1) problems.push(`leaderboard.json → boards.${dimension.key}[${position}].rank: 应为 ${position + 1}`);
      const model = expected.find((item) => item.id === row.id);
      if (!model) {
        problems.push(`leaderboard.json → boards.${dimension.key}[${position}].id: 模型 ${row.id} 不在 models.json`);
        return;
      }
      const want = dimension.key === "overall" ? model.overall : Math.round(model.scores[dimension.key] || 0);
      if (row.score !== want) {
        problems.push(`leaderboard.json → boards.${dimension.key}[${position}].score: ${row.score} 与重算值 ${want} 不一致`);
      }
    });
  }

  // —— 日报与索引 ——
  const reportsDir = path.join(dataDir, "reports");
  const files = fs.existsSync(reportsDir)
    ? fs.readdirSync(reportsDir).filter((file) => DATE_KEY.test(file.replace(/\.json$/, "")) && file.endsWith(".json"))
    : [];
  const fileDates = new Set(files.map((file) => file.replace(/\.json$/, "")));

  for (const entry of index) {
    if (!fileDates.has(entry.date)) {
      problems.push(`reports/index.json → ${entry.date}: 索引存在但缺少 data/reports/${entry.date}.json`);
      continue;
    }
    const report = readJSON(path.join(reportsDir, `${entry.date}.json`), null);
    if (!report) {
      problems.push(`reports/${entry.date}.json: 缺失或不是合法 JSON`);
      continue;
    }
    collectIssues(`reports/${entry.date}.json`, ReportSchema, report, problems);
    if (report.date !== entry.date) problems.push(`reports/${entry.date}.json → date: 文件名为 ${entry.date}，内容为 ${report.date}`);
    if (report.items?.length !== entry.itemCount) {
      problems.push(`reports/index.json → ${entry.date}.itemCount: 索引 ${entry.itemCount}，实际 ${report.items?.length}`);
    }
    if (report.headline !== entry.headline) problems.push(`reports/index.json → ${entry.date}.headline: 与日报内容不一致`);

    const ids = new Set();
    for (const item of report.items || []) {
      if (ids.has(item.id)) problems.push(`reports/${entry.date}.json → items: id ${item.id} 重复`);
      ids.add(item.id);
    }
    if (report.stats?.selected !== report.items?.length) {
      problems.push(`reports/${entry.date}.json → stats.selected: ${report.stats?.selected}，实际 ${report.items?.length}`);
    }
    if ((report.stats?.fetched ?? 0) < (report.items?.length ?? 0)) {
      problems.push(`reports/${entry.date}.json → stats.fetched: 抓取数小于入选数`);
    }
    for (const id of report.topStoryIds || []) {
      if (!ids.has(id)) problems.push(`reports/${entry.date}.json → topStoryIds: ${id} 不在 items 中`);
    }
    for (let position = 1; position < (report.items?.length ?? 0); position += 1) {
      if (report.items[position].importance > report.items[position - 1].importance) {
        problems.push(`reports/${entry.date}.json → items[${position}]: 未按 importance 降序`);
        break;
      }
    }
  }

  for (const date of fileDates) {
    if (!index.some((entry) => entry.date === date)) problems.push(`reports/${date}.json: 有文件但没有进入 index.json`);
  }

  const sortedIndex = [...index].sort((a, b) => b.date.localeCompare(a.date));
  if (index.some((entry, position) => entry.date !== sortedIndex[position].date)) {
    problems.push("reports/index.json: 未按日期倒序排列");
  }

  if (meta.lastReportDate && !fileDates.has(meta.lastReportDate)) {
    problems.push(`meta.json → lastReportDate: ${meta.lastReportDate} 没有对应的日报文件`);
  }
  if (meta.lastRun?.selected != null && index[0] && meta.lastRun.selected !== index[0].itemCount) {
    problems.push(`meta.json → lastRun.selected: ${meta.lastRun.selected} 与最新一期条数 ${index[0].itemCount} 不一致`);
  }

  // —— 评分历史 ——
  const allowedUrls = new Set();
  for (const date of [...fileDates].sort().slice(-8)) {
    const report = readJSON(path.join(reportsDir, `${date}.json`), null);
    for (const item of report?.items || []) allowedUrls.add(item.url);
  }
  for (const entry of history.entries || []) {
    if (!modelIds.has(entry.modelId)) problems.push(`models-history.json → ${entry.date}: 未知模型 ${entry.modelId}`);
    for (const [key, change] of Object.entries(entry.changes || {})) {
      if (!SCORE_KEYS.includes(key)) problems.push(`models-history.json → ${entry.modelId}.${key}: 未知维度`);
      const delta = Math.abs(change.to - change.from);
      if (delta > (config.maxScoreDeltaPerUpdate || 3)) {
        problems.push(`models-history.json → ${entry.modelId}.${key}: 单次变了 ${delta} 分，超过上限 ${config.maxScoreDeltaPerUpdate}`);
      }
    }
    for (const url of entry.evidence || []) {
      // history 是写入当时的快照，日报重跑后条目可能变化，所以这里只提示不阻断。
      if (!allowedUrls.has(url)) {
        warnings.push(`models-history.json → ${entry.modelId}: 证据 ${url} 不在当前近 8 天日报中（日报可能被重跑过）`);
      }
    }
  }

  return { errors: problems, warnings };
}

function main() {
  const asJson = process.argv.includes("--json");
  const { errors, warnings } = validateDataset();

  if (asJson) {
    console.log(JSON.stringify({ ok: errors.length === 0, errorCount: errors.length, warningCount: warnings.length, errors, warnings }, null, 2));
  } else {
    if (!errors.length) console.log("[data] 校验通过：config / models / leaderboard / reports / history 自洽");
    for (const warning of warnings) console.warn(`[data] 提示：${warning}`);
    if (errors.length) {
      console.error(`[data] 发现 ${errors.length} 个问题：`);
      for (const problem of errors) console.error(`  - ${problem}`);
    }
  }

  if (errors.length) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
