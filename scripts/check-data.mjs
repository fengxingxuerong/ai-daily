import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { z } from "zod";
import { CATEGORIES, ROOT, readJSON } from "./lib/utils.mjs";
import { BENCHMARK_KEYS, DIMENSIONS, buildBoards, withBenchmarks } from "./lib/leaderboard.mjs";

const SOURCE_KEYS = ["bilibili", "hackernews", "arxiv", "github", "weibo", "zhihu", "x", "rss"];
const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
const BENCHMARK_NAMES = { coding: "FrontierCode-AA 2.0", reasoning: "HLE-Diamond", toolUse: "AutomationBench-AA" };
const EVALUATION_HOSTS = ["artificialanalysis.ai"];

const timestamp = z.string().refine((value) => !Number.isNaN(Date.parse(value)), "不是可解析的时间");
const httpUrl = z.string().refine((value) => /^https?:\/\/\S+$/i.test(value), "必须是 http(s) 链接");

const BenchmarkMetricSchema = z.object({
  score: z.number().min(0).max(100),
  raw: z.string().min(1),
  benchmark: z.string().min(1),
  version: z.string().min(1),
  mode: z.string().min(1),
  sourceType: z.literal("independent-evaluation"),
  sourceUrl: httpUrl,
  sourceTitle: z.string().min(1),
  observedAt: timestamp,
  retrievedAt: timestamp,
});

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
  correction: z.object({
    note: z.string().min(4).max(400),
    correctedAt: timestamp,
  }).optional(),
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

const InsightItemSchema = ReportItemSchema.extend({
  date: z.string().regex(DATE_KEY),
  key: z.string().min(1),
  correction: ReportItemSchema.shape.correction.nullable(),
});

const WeeklyInsightSchema = z.object({
  weekStart: z.string().regex(DATE_KEY),
  weekEnd: z.string().regex(DATE_KEY),
  headline: z.string().min(2),
  overview: z.string().min(10),
  itemCount: z.number().int().min(0),
  categories: z.record(z.string(), z.number().int().min(0)),
  topItems: z.array(InsightItemSchema),
});

const TrendInsightSchema = z.object({
  topic: z.string().min(1),
  count: z.number().int().min(0),
  previousCount: z.number().int().min(0),
  change: z.number().int(),
  score: z.number(),
});

const EventInsightSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  summary: z.string().min(1),
  firstSeenAt: timestamp,
  lastSeenAt: timestamp,
  sourceCount: z.number().int().min(1),
  sources: z.array(z.string().min(1)),
  heat: z.number(),
  evidence: z.array(z.object({ title: z.string().min(1), url: httpUrl, sourceName: z.string().min(1), date: z.string().regex(DATE_KEY) })),
  context: z.object({ firstSeenAt: timestamp, lastSeenAt: timestamp, sourceCount: z.number().int().min(1), updateCount: z.number().int().min(1) }),
  impact: z.array(z.string().min(1)).min(1),
  judgment: z.object({ level: z.enum(["multi-source", "single-source", "unverified"]), text: z.string().min(1) }),
  nextSignal: z.array(z.string().min(1)).min(1),
  items: z.array(InsightItemSchema).min(1),
});

const InsightsSchema = z.object({
  generatedAt: timestamp,
  weekly: z.array(WeeklyInsightSchema),
  trends: z.array(TrendInsightSchema),
  events: z.array(EventInsightSchema),
});

const GithubTrendsSchema = z.object({
  generatedAt: timestamp,
  repos: z.array(z.object({
    fullName: z.string().min(1),
    url: httpUrl,
    description: z.string(),
    language: z.string().nullable(),
    stars: z.number().int().min(0).nullable(),
    starsToday: z.number().int().min(0).nullable(),
    sourceName: z.string().min(1),
    createdAt: timestamp.nullable(),
    pushedAt: timestamp.nullable(),
    active: z.boolean(),
    firstSeenAt: timestamp,
    lastSeenAt: timestamp,
    change24h: z.number().int().nullable(),
    change7d: z.number().int().nullable(),
    history: z.array(z.object({ at: timestamp, stars: z.number().int().min(0) })).max(30),
  })),
});

const SourceHealthSchema = z.object({
  updatedAt: timestamp,
  sources: z.array(z.object({
    id: z.string().min(1),
    name: z.string().min(1),
    active: z.boolean(),
    status: z.enum(["healthy", "degraded", "failed"]),
    lastAttemptAt: timestamp,
    lastSuccessAt: timestamp.nullable(),
    lastError: z.string().nullable(),
    consecutiveFailures: z.number().int().min(0),
    totalAttempts: z.number().int().min(0),
    totalSuccesses: z.number().int().min(0),
    successRate: z.number().min(0).max(1),
    fetched: z.number().int().min(0),
    relevantCount: z.number().int().min(0),
    aiRatio: z.number().min(0).max(1),
    durationMs: z.number().int().min(0),
  })),
});

const WeightsSchema = z.record(z.string(), z.number().min(0).max(1));

const ConfigSchema = z.object({
  siteName: z.string().min(1),
  timezone: z.string().min(1),
  weights: WeightsSchema,
  overallMinCoverage: z.number().min(0).max(1),
  maxReportItems: z.number().int().min(1),
});

const ModelSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  vendor: z.string().min(1),
  country: z.string().min(1),
  releaseDate: z.string().min(4),
  contextWindow: z.number().int().positive().nullable(),
  price: z.object({ input: z.number().min(0), output: z.number().min(0) }).nullable(),
  openSource: z.boolean(),
  benchmarks: z.record(z.string(), BenchmarkMetricSchema),
  updatedAt: timestamp,
});

const WatchlistModelSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  vendor: z.string().min(1),
  country: z.string().min(1),
  releaseDate: z.string().min(4),
  reason: z.string().min(1),
  sourceUrl: httpUrl,
});

const ModelsDocSchema = z.object({
  updatedAt: timestamp,
  note: z.string().optional(),
  models: z.array(ModelSchema).min(1),
  watchlist: z.array(WatchlistModelSchema).default([]),
});

const RowSchema = z.object({
  rank: z.number().int().min(1),
  id: z.string().min(1),
  name: z.string().min(1),
  vendor: z.string().min(1),
  openSource: z.boolean(),
  score: z.number(),
  coverage: z.number().min(0).max(1),
});

const LeaderboardSchema = z.object({
  generatedAt: timestamp,
  modelsUpdatedAt: timestamp,
  weights: WeightsSchema,
  overallMinCoverage: z.number().min(0).max(1),
  dimensions: z.array(z.object({ key: z.string(), label: z.string(), desc: z.string(), benchmark: z.string().optional(), sourceUrl: httpUrl.optional() })).min(1),
  boards: z.record(z.string(), z.array(RowSchema)),
  insight: z.string(),
});

const MetaSchema = z.object({
  lastRunAt: z.union([z.string(), z.null()]),
  lastReportDate: z.union([z.string(), z.null()]),
  lastModelsUpdate: z.union([z.string(), z.null()]),
  lastRun: z.object({
    fetched: z.number().int().min(0),
    selected: z.number().int().min(0),
    errors: z.number().int().min(0),
    failedSources: z.array(z.string()).optional(),
    generatedBy: z.enum(["llm", "fallback"]),
  }).optional(),
});

function collectIssues(label, schema, value, problems) {
  const parsed = schema.safeParse(value);
  if (parsed.success) return;
  for (const issue of parsed.error.issues) {
    const at = issue.path.length ? issue.path.join(".") : "(根)";
    problems.push(`${label} → ${at}: ${issue.message}`);
  }
}

function validateBenchmarkSources(models, problems, warnings) {
  for (const model of models) {
    for (const key of Object.keys(model.benchmarks || {})) {
      const metric = model.benchmarks[key];
      const label = `models.json → ${model.id}.benchmarks.${key}`;
      if (!BENCHMARK_KEYS.includes(key)) {
        problems.push(`${label}: 未知基准维度 ${key}`);
        continue;
      }
      if (metric.benchmark !== BENCHMARK_NAMES[key]) {
        problems.push(`${label}.benchmark: 应为 ${BENCHMARK_NAMES[key]}`);
      }
      if (metric.sourceType !== "independent-evaluation") {
        problems.push(`${label}.sourceType: 必须来自 Artificial Analysis 独立评测，并标为 independent-evaluation`);
      }
      let host = "";
      try {
        host = new URL(metric.sourceUrl).hostname;
      } catch {
        problems.push(`${label}.sourceUrl: 非法 URL`);
      }
      if (host && !EVALUATION_HOSTS.some((allowed) => host === allowed || host.endsWith(`.${allowed}`))) {
        problems.push(`${label}.sourceUrl: 非允许的独立评测域名 ${host}`);
      }
      const ageDays = (Date.now() - Date.parse(metric.observedAt)) / 86_400_000;
      if (ageDays > 180) warnings.push(`${label}: 基准结果已 ${Math.floor(ageDays)} 天未更新`);
    }
  }
}

export function validateDataset(dataDir = path.join(ROOT, "data")) {
  const problems = [];
  const warnings = [];
  const read = (name, fallback) => readJSON(path.join(dataDir, name), fallback);

  const config = read("config.json", null);
  const modelsDoc = read("models.json", null);
  const leaderboard = read("leaderboard.json", null);
  const meta = read("meta.json", null);
  const index = read(path.join("reports", "index.json"), null);
  const insights = read("insights.json", null);
  const sourceHealth = read("source-health.json", null);
  const githubTrends = read("github-trends.json", null);

  if (!config) problems.push("config.json: 缺失或不是合法 JSON");
  if (!modelsDoc) problems.push("models.json: 缺失或不是合法 JSON");
  if (!leaderboard) problems.push("leaderboard.json: 缺失或不是合法 JSON");
  if (!meta) problems.push("meta.json: 缺失或不是合法 JSON");
  if (!index) problems.push("reports/index.json: 缺失或不是合法 JSON");
  if (!insights) problems.push("insights.json: 缺失或不是合法 JSON");
  if (!sourceHealth) problems.push("source-health.json: 缺失或不是合法 JSON");
  if (!githubTrends) problems.push("github-trends.json: 缺失或不是合法 JSON");
  if (problems.length) return { errors: problems, warnings };

  collectIssues("config.json", ConfigSchema, config, problems);
  collectIssues("models.json", ModelsDocSchema, modelsDoc, problems);
  collectIssues("leaderboard.json", LeaderboardSchema, leaderboard, problems);
  collectIssues("meta.json", MetaSchema, meta, problems);
  collectIssues("reports/index.json", z.array(ReportMetaSchema), index, problems);
  collectIssues("insights.json", InsightsSchema, insights, problems);
  collectIssues("source-health.json", SourceHealthSchema, sourceHealth, problems);
  collectIssues("github-trends.json", GithubTrendsSchema, githubTrends, problems);

  const sourceIds = new Set();
  for (const source of sourceHealth?.sources || []) {
    if (sourceIds.has(source.id)) problems.push(`source-health.json → ${source.id}: 渠道 id 重复`);
    sourceIds.add(source.id);
    if (source.relevantCount > source.fetched) problems.push(`source-health.json → ${source.id}: relevantCount 不能大于 fetched`);
    if (source.totalSuccesses > source.totalAttempts) problems.push(`source-health.json → ${source.id}: totalSuccesses 不能大于 totalAttempts`);
  }
  for (const event of insights?.events || []) {
    for (const item of event.items) {
      if (item.key !== `${item.date}:${item.id}`) problems.push(`insights.json → ${event.id}: 条目 key 与 date/id 不一致`);
    }
  }

  const weightSum = BENCHMARK_KEYS.reduce((sum, key) => sum + (Number(config.weights?.[key]) || 0), 0);
  if (Math.abs(weightSum - 1) > 0.001) problems.push(`config.json → weights: 三项权重和为 ${weightSum.toFixed(3)}，应为 1`);

  const modelIds = new Set();
  for (const model of modelsDoc.models || []) {
    if (modelIds.has(model.id)) problems.push(`models.json → ${model.id}: id 重复`);
    modelIds.add(model.id);
  }
  validateBenchmarkSources(modelsDoc.models || [], problems, warnings);
  for (const model of modelsDoc.models || []) {
    const missing = BENCHMARK_KEYS.filter((key) => !model.benchmarks?.[key]);
    if (missing.length) problems.push(`models.json → ${model.id}: 缺少 ${missing.join("、")}，请移入 watchlist，不参与排名`);
  }
  const watchlistIds = new Set((modelsDoc.watchlist || []).map((model) => model.id));
  for (const model of modelsDoc.models || []) {
    if (watchlistIds.has(model.id)) problems.push(`models.json → ${model.id}: 不能同时出现在 models 与 watchlist`);
  }
  if (meta.lastModelsUpdate !== modelsDoc.updatedAt) {
    problems.push(`meta.json → lastModelsUpdate: ${meta.lastModelsUpdate || "(空)"} 与 models.json.updatedAt ${modelsDoc.updatedAt} 不一致`);
  }

  const expected = withBenchmarks(modelsDoc.models || [], config.weights, config.overallMinCoverage);
  const expectedBoards = buildBoards(expected);
  if (leaderboard.dimensions?.map((dimension) => dimension.key).join(",") !== DIMENSIONS.map((dimension) => dimension.key).join(",")) {
    problems.push("leaderboard.json → dimensions: 维度或顺序与基准定义不一致");
  }
  for (const dimension of DIMENSIONS) {
    const rows = leaderboard.boards?.[dimension.key];
    if (!Array.isArray(rows)) {
      problems.push(`leaderboard.json → boards.${dimension.key}: 缺失`);
      continue;
    }
    const wantRows = expectedBoards[dimension.key];
    if (rows.length !== wantRows.length) {
      problems.push(`leaderboard.json → boards.${dimension.key}: ${rows.length} 行，应为 ${wantRows.length} 行`);
      continue;
    }
    rows.forEach((row, position) => {
      const want = wantRows[position];
      if (row.rank !== position + 1) problems.push(`leaderboard.json → boards.${dimension.key}[${position}].rank: 应为 ${position + 1}`);
      if (row.id !== want.id) problems.push(`leaderboard.json → boards.${dimension.key}[${position}].id: 应为 ${want.id}`);
      if (row.score !== want.score) problems.push(`leaderboard.json → boards.${dimension.key}[${position}].score: ${row.score} 与重算值 ${want.score} 不一致`);
      if (row.coverage !== want.coverage) problems.push(`leaderboard.json → boards.${dimension.key}[${position}].coverage: 与模型覆盖度不一致`);
    });
  }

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
    if (report.items?.length !== entry.itemCount) problems.push(`reports/index.json → ${entry.date}.itemCount: 索引 ${entry.itemCount}，实际 ${report.items?.length}`);
    if (report.headline !== entry.headline) problems.push(`reports/index.json → ${entry.date}.headline: 与日报内容不一致`);

    const ids = new Set();
    for (const item of report.items || []) {
      if (ids.has(item.id)) problems.push(`reports/${entry.date}.json → items: id ${item.id} 重复`);
      ids.add(item.id);
    }
    if (report.stats?.selected !== report.items?.length) problems.push(`reports/${entry.date}.json → stats.selected: ${report.stats?.selected}，实际 ${report.items?.length}`);
    if ((report.stats?.fetched ?? 0) < (report.items?.length ?? 0)) problems.push(`reports/${entry.date}.json → stats.fetched: 抓取数小于入选数`);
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
  if (index.some((entry, position) => entry.date !== sortedIndex[position].date)) problems.push("reports/index.json: 未按日期倒序排列");

  if (meta.lastReportDate && !fileDates.has(meta.lastReportDate)) problems.push(`meta.json → lastReportDate: ${meta.lastReportDate} 没有对应的日报文件`);
  if (meta.lastRun?.selected != null && index[0] && meta.lastRun.selected !== index[0].itemCount) problems.push(`meta.json → lastRun.selected: ${meta.lastRun.selected} 与最新一期条数 ${index[0].itemCount} 不一致`);

  return { errors: problems, warnings };
}

function main() {
  const asJson = process.argv.includes("--json");
  const { errors, warnings } = validateDataset();
  if (asJson) {
    console.log(JSON.stringify({ ok: errors.length === 0, errorCount: errors.length, warningCount: warnings.length, errors, warnings }, null, 2));
  } else {
    if (!errors.length) console.log("[data] 校验通过：config / models / leaderboard / reports 自洽");
    for (const warning of warnings) console.warn(`[data] 提示：${warning}`);
    if (errors.length) {
      console.error(`[data] 发现 ${errors.length} 个问题：`);
      for (const problem of errors) console.error(`  - ${problem}`);
    }
  }
  if (errors.length) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
