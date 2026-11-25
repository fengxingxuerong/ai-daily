import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { ROOT } from "../scripts/lib/utils.mjs";
import { buildBoards, withBenchmarks } from "../scripts/lib/leaderboard.mjs";
import { validateDataset } from "../scripts/check-data.mjs";

const CONFIG = {
  siteName: "AI 日报",
  timezone: "Asia/Shanghai",
  weights: { coding: 0.4, reasoning: 0.3, toolUse: 0.3 },
  overallMinCoverage: 1,
  maxReportItems: 24,
};

function metric(score, key) {
  const definitions = {
    coding: { benchmark: "FrontierCode-AA 2.0", sourceType: "independent-evaluation", sourceUrl: "https://artificialanalysis.ai/example" },
    reasoning: { benchmark: "HLE-Diamond", sourceType: "independent-evaluation", sourceUrl: "https://artificialanalysis.ai/example" },
    toolUse: { benchmark: "AutomationBench-AA", sourceType: "independent-evaluation", sourceUrl: "https://artificialanalysis.ai/example" },
  };
  return {
    score,
    raw: `${score}%`,
    version: "test",
    mode: "test",
    sourceTitle: "Test source",
    observedAt: "2026-11-25",
    retrievedAt: "2026-11-25",
    ...definitions[key],
  };
}

function fixture(mutate) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ai-daily-case-"));
  fs.mkdirSync(path.join(dir, "reports"), { recursive: true });

  const models = [
    {
      id: "model-a",
      name: "Model A",
      vendor: "Vendor A",
      country: "US",
      releaseDate: "2026-06-01",
      contextWindow: 200000,
      price: { input: 3, output: 15 },
      openSource: false,
      updatedAt: "2026-11-25",
      benchmarks: { coding: metric(92, "coding"), reasoning: metric(90, "reasoning"), toolUse: metric(89, "toolUse") },
    },
    {
      id: "model-b",
      name: "Model B",
      vendor: "Vendor B",
      country: "CN",
      releaseDate: "2026-05-01",
      contextWindow: 128000,
      price: { input: 0.5, output: 2 },
      openSource: true,
      updatedAt: "2026-11-25",
      benchmarks: { coding: metric(72, "coding"), reasoning: metric(70, "reasoning"), toolUse: metric(68, "toolUse") },
    },
  ];

  const report = {
    date: "2026-11-24",
    generatedAt: "2026-11-23T22:34:13.299Z",
    generatedBy: "llm",
    model: "bailu-2.8",
    headline: "测试头条标题",
    overview: "这是一段用于测试的导语，长度足够通过校验。",
    topStoryIds: ["item-1"],
    items: [
      { id: "item-1", title: "第一条资讯", summary: "这是一条用于校验的摘要。", source: "rss", sourceName: "TechCrunch AI", url: "https://example.com/news/1", publishedAt: "2026-11-23T10:00:00Z", tags: ["模型"], category: "模型发布", importance: 88 },
      { id: "item-2", title: "第二条资讯", summary: "这也是一条用于校验的摘要。", source: "hackernews", sourceName: "Hacker News", url: "https://example.com/news/2", publishedAt: "2026-11-23T09:00:00Z", tags: ["开源"], category: "开源项目", importance: 70 },
    ],
    stats: { fetched: 10, selected: 2, sources: { "TechCrunch AI": 1, "Hacker News": 1 } },
  };

  const files = {
    "config.json": CONFIG,
    "models.json": { updatedAt: "2026-11-25", models },
    "leaderboard.json": {
      generatedAt: "2026-11-25T00:00:00.000Z",
      modelsUpdatedAt: "2026-11-25",
      weights: CONFIG.weights,
      overallMinCoverage: CONFIG.overallMinCoverage,
      dimensions: [
        { key: "overall", label: "综合", desc: "综合" },
        { key: "coding", label: "代码", desc: "代码" },
        { key: "reasoning", label: "推理", desc: "推理" },
        { key: "toolUse", label: "工具调用", desc: "工具调用" },
      ],
      boards: buildBoards(withBenchmarks(models, CONFIG.weights, CONFIG.overallMinCoverage)),
      insight: "测试说明",
    },
    "meta.json": {
      lastRunAt: "2026-11-23T22:40:00.000Z",
      lastReportDate: "2026-11-24",
      lastModelsUpdate: "2026-11-25",
      lastRun: { fetched: 10, selected: 2, errors: 0, generatedBy: "llm" },
    },
    "insights.json": { generatedAt: "2026-11-25T00:00:00.000Z", weekly: [], trends: [], events: [] },
    "source-health.json": { updatedAt: "2026-11-25T00:00:00.000Z", sources: [] },
    "github-trends.json": { generatedAt: "2026-11-25T00:00:00.000Z", repos: [] },
    "reports/index.json": [{ date: "2026-11-24", headline: "测试头条标题", itemCount: 2, generatedAt: "2026-11-23T22:34:13.299Z", generatedBy: "llm" }],
    "reports/2026-11-24.json": report,
  };

  const io = {
    dir,
    read: (name) => JSON.parse(fs.readFileSync(path.join(dir, name), "utf8")),
    write: (name, value) => fs.writeFileSync(path.join(dir, name), JSON.stringify(value, null, 2)),
  };
  for (const [name, value] of Object.entries(files)) io.write(name, value);
  if (mutate) mutate(io);
  return validateDataset(dir);
}

test("原始 fixture 通过校验（确认测试底座本身合法）", () => assert.deepEqual(fixture().errors, []));
test("当前仓库 data/ 通过校验", () => assert.deepEqual(validateDataset().errors, []));

test("缺失 config.json 时直接报错并跳过后续检查", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ai-daily-empty-"));
  const { errors } = validateDataset(dir);
  assert.ok(errors.length >= 1);
  assert.match(errors.join("\n"), /config\.json/);
});

test("权重和不为 1 会被拦下", () => {
  const { errors } = fixture((io) => {
    const config = io.read("config.json");
    config.weights.coding = 0.3;
    io.write("config.json", config);
  });
  assert.ok(errors.some((error) => /权重和/.test(error)), errors.join("\n"));
});

test("基准分数与重算值不一致会被拦下", () => {
  const { errors } = fixture((io) => {
    const leaderboard = io.read("leaderboard.json");
    leaderboard.boards.overall[0].score += 5;
    io.write("leaderboard.json", leaderboard);
  });
  assert.ok(errors.some((error) => /boards\.overall\[0\]\.score/.test(error)), errors.join("\n"));
});

test("榜单缺少某个维度会被拦下", () => {
  const { errors } = fixture((io) => {
    const leaderboard = io.read("leaderboard.json");
    delete leaderboard.boards.toolUse;
    io.write("leaderboard.json", leaderboard);
  });
  assert.ok(errors.some((error) => /boards\.toolUse: 缺失/.test(error)), errors.join("\n"));
});

test("非独立评测域名会被拦下", () => {
  const { errors } = fixture((io) => {
    const models = io.read("models.json");
    models.models[0].benchmarks.coding.sourceUrl = "https://example.com/fake";
    io.write("models.json", models);
  });
  assert.ok(errors.some((error) => /非允许的独立评测域名/.test(error)), errors.join("\n"));
});

test("非独立评测来源会被拦下", () => {
  const { errors } = fixture((io) => {
    const models = io.read("models.json");
    models.models[0].benchmarks.reasoning.sourceType = "vendor-reported";
    io.write("models.json", models);
  });
  assert.ok(errors.some((error) => /reasoning\.sourceType/.test(error)), errors.join("\n"));
});

test("同一型号不能同时进入 models 与 watchlist", () => {
  const { errors } = fixture((io) => {
    const models = io.read("models.json");
    models.watchlist = [{ id: "model-a", name: "Model A", vendor: "Vendor A", country: "US", releaseDate: "2026-06-01", reason: "duplicate", sourceUrl: "https://example.com/model-a" }];
    io.write("models.json", models);
  });
  assert.ok(errors.some((error) => /不能同时出现在 models 与 watchlist/.test(error)), errors.join("\n"));
});

test("模型更新时间与 models.json 不一致会被拦下", () => {
  const { errors } = fixture((io) => {
    const meta = io.read("meta.json");
    meta.lastModelsUpdate = "2026-11-24";
    io.write("meta.json", meta);
  });
  assert.ok(errors.some((error) => /lastModelsUpdate/.test(error)), errors.join("\n"));
});

test("缺失基准的模型必须移到 watchlist", () => {
  const { errors } = fixture((io) => {
    const models = io.read("models.json");
    delete models.models[0].benchmarks.toolUse;
    io.write("models.json", models);
  });
  assert.ok(errors.some((error) => /缺少 toolUse，请移入 watchlist/.test(error)), errors.join("\n"));
});

test("日报条目未按 importance 降序会被拦下", () => {
  const { errors } = fixture((io) => {
    const report = io.read("reports/2026-11-24.json");
    [report.items[0], report.items[1]] = [report.items[1], report.items[0]];
    io.write("reports/2026-11-24.json", report);
  });
  assert.ok(errors.some((error) => /importance 降序/.test(error)), errors.join("\n"));
});

test("索引条数与日报实际条数不一致会被拦下", () => {
  const { errors } = fixture((io) => {
    const index = io.read("reports/index.json");
    index[0].itemCount += 1;
    io.write("reports/index.json", index);
  });
  assert.ok(errors.some((error) => /itemCount/.test(error)), errors.join("\n"));
});

test("日报里的非 http 链接会被拦下", () => {
  const { errors } = fixture((io) => {
    const report = io.read("reports/2026-11-24.json");
    report.items[0].url = "javascript:alert(1)";
    io.write("reports/2026-11-24.json", report);
  });
  assert.ok(errors.some((error) => /items\.0\.url/.test(error)), errors.join("\n"));
});

test("合法勘误保留原条目并通过校验", () => {
  const { errors } = fixture((io) => {
    const report = io.read("reports/2026-11-24.json");
    report.items[0].correction = { note: "原文实际为三家公司，前稿误写为五家。", correctedAt: "2026-11-25T08:00:00.000Z" };
    io.write("reports/2026-11-24.json", report);
  });
  assert.deepEqual(errors, []);
});

test("勘误说明过短或时间非法会被拦下", () => {
  const short = fixture((io) => {
    const report = io.read("reports/2026-11-24.json");
    report.items[0].correction = { note: "错了", correctedAt: "2026-11-25T08:00:00.000Z" };
    io.write("reports/2026-11-24.json", report);
  });
  assert.ok(short.errors.some((error) => /correction\.note/.test(error)), short.errors.join("\n"));

  const invalidTime = fixture((io) => {
    const report = io.read("reports/2026-11-24.json");
    report.items[0].correction = { note: "这是一条有效的勘误说明。", correctedAt: "not-a-date" };
    io.write("reports/2026-11-24.json", report);
  });
  assert.ok(invalidTime.errors.some((error) => /correction\.correctedAt/.test(error)), invalidTime.errors.join("\n"));
});

test("源健康条目计数与历史成功率必须自洽", () => {
  const { errors } = fixture((io) => {
    const health = io.read("source-health.json");
    health.sources = [{
      id: "rss", name: "RSS", active: true, status: "healthy", lastAttemptAt: "2026-11-25T08:00:00.000Z",
      lastSuccessAt: "2026-11-25T08:00:00.000Z", lastError: null, consecutiveFailures: 0,
      totalAttempts: 1, totalSuccesses: 1, successRate: 1, fetched: 1, relevantCount: 2, aiRatio: 2, durationMs: 10,
    }];
    io.write("source-health.json", health);
  });
  assert.ok(errors.some((error) => /relevantCount 不能大于 fetched/.test(error)), errors.join("\n"));
  assert.ok(errors.some((error) => /aiRatio/.test(error)), errors.join("\n"));
});

test("事件条目 key 必须与日期和 id 一致", () => {
  const { errors } = fixture((io) => {
    const report = io.read("reports/2026-11-24.json");
    const source = report.items[0];
    const insights = io.read("insights.json");
    insights.events = [{
      id: "event-1", title: source.title, summary: source.summary, firstSeenAt: report.generatedAt, lastSeenAt: report.generatedAt,
      sourceCount: 1, sources: [source.sourceName], heat: 80,
      evidence: [{ title: source.title, url: source.url, sourceName: source.sourceName, date: report.date }],
      context: { firstSeenAt: report.generatedAt, lastSeenAt: report.generatedAt, sourceCount: 1, updateCount: 1 },
      impact: ["行业影响仍待观察"],
      judgment: { level: "single-source", text: "单一来源观察，暂不作为已证实行业结论。" },
      nextSignal: ["等待更多可核实证据"],
      items: [{ ...source, date: report.date, key: "wrong", correction: null }],
    }];
    io.write("insights.json", insights);
  });
  assert.ok(errors.some((error) => /条目 key 与 date\/id 不一致/.test(error)), errors.join("\n"));
});
