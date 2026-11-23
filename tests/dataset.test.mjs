import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { ROOT } from "../scripts/lib/utils.mjs";
import { buildBoards, withOverall } from "../scripts/lib/leaderboard.mjs";
import { validateDataset } from "../scripts/check-data.mjs";

/**
 * 每个用例在系统临时目录里新建一份最小但合法的数据集，改坏一处再校验。
 * 不用 fs.cpSync 复制真实 data：Windows 上它会被 safe-delete shim 拦崩（0xC0000409）。
 * 也不在用例里递归删目录，同样会撞 shim；临时文件由系统回收。
 */
const SCORES_A = {
  frontend: 90,
  backend: 88,
  coding: 92,
  reasoning: 90,
  longContext: 86,
  chinese: 88,
  toolUse: 89,
  value: 70,
};
const SCORES_B = {
  frontend: 70,
  backend: 75,
  coding: 72,
  reasoning: 74,
  longContext: 80,
  chinese: 78,
  toolUse: 71,
  value: 92,
};

const CONFIG = {
  siteName: "AI 日报",
  timezone: "Asia/Shanghai",
  weights: {
    frontend: 0.12,
    backend: 0.13,
    coding: 0.18,
    reasoning: 0.18,
    longContext: 0.1,
    chinese: 0.1,
    toolUse: 0.1,
    value: 0.09,
  },
  maxScoreDeltaPerUpdate: 3,
  maxModelsPerUpdate: 5,
  maxReportItems: 24,
  modelsUpdateWeekday: 0,
};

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
      scores: SCORES_A,
      trend: 1.2,
      strengths: ["代码"],
      weaknesses: ["价格"],
      bestFor: "重构",
      evidence: [{ title: "发布", url: "https://example.com/a" }],
      updatedAt: "2026-11-24",
      confidence: "live",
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
      scores: SCORES_B,
      trend: -0.4,
      strengths: ["性价比"],
      weaknesses: ["长文"],
      bestFor: "批量任务",
      evidence: [],
      updatedAt: "2026-11-24",
      confidence: "baseline",
    },
  ];

  const withScores = withOverall(models, CONFIG.weights);
  const report = {
    date: "2026-11-24",
    generatedAt: "2026-11-23T22:34:13.299Z",
    generatedBy: "llm",
    model: "bailu-2.8",
    headline: "测试头条标题",
    overview: "这是一段用于测试的导语，长度足够通过校验。",
    topStoryIds: ["item-1"],
    items: [
      {
        id: "item-1",
        title: "第一条资讯",
        summary: "这是一条用于校验的摘要。",
        source: "rss",
        sourceName: "TechCrunch AI",
        url: "https://example.com/news/1",
        publishedAt: "2026-11-23T10:00:00Z",
        tags: ["模型"],
        category: "模型发布",
        importance: 88,
        editorNote: "值得关注的一次发布",
      },
      {
        id: "item-2",
        title: "第二条资讯",
        summary: "这也是一条用于校验的摘要。",
        source: "hackernews",
        sourceName: "Hacker News",
        url: "https://example.com/news/2",
        publishedAt: "2026-11-23T09:00:00Z",
        tags: ["开源"],
        category: "开源项目",
        importance: 70,
      },
    ],
    stats: { fetched: 10, selected: 2, sources: { "TechCrunch AI": 1, "Hacker News": 1 } },
  };

  const files = {
    "config.json": CONFIG,
    "models.json": { updatedAt: "2026-11-24", models },
    "leaderboard.json": {
      generatedAt: "2026-11-23T22:40:00.000Z",
      modelsUpdatedAt: "2026-11-24",
      weights: CONFIG.weights,
      dimensions: buildBoards(withScores)
        ? [
            { key: "overall", label: "综合", desc: "综合" },
            { key: "frontend", label: "前端", desc: "前端" },
            { key: "backend", label: "后端", desc: "后端" },
            { key: "coding", label: "代码", desc: "代码" },
            { key: "reasoning", label: "推理", desc: "推理" },
            { key: "longContext", label: "长文", desc: "长文" },
            { key: "chinese", label: "中文", desc: "中文" },
            { key: "toolUse", label: "工具", desc: "工具" },
            { key: "value", label: "性价比", desc: "性价比" },
          ]
        : [],
      boards: buildBoards(withScores),
      insight: "测试观察",
    },
    "meta.json": {
      lastRunAt: "2026-11-23T22:40:00.000Z",
      lastReportDate: "2026-11-24",
      lastModelsUpdate: "2026-11-24",
      lastRun: { fetched: 10, selected: 2, errors: 0, generatedBy: "llm" },
    },
    "models-history.json": {
      entries: [
        {
          date: "2026-11-24",
          modelId: "model-a",
          name: "Model A",
          changes: { coding: { from: 90, to: 92 } },
          reason: "发布新版本",
          evidence: ["https://example.com/news/1"],
          overallBefore: 88.1,
          overallAfter: 88.5,
        },
      ],
    },
    "reports/index.json": [
      {
        date: "2026-11-24",
        headline: "测试头条标题",
        itemCount: 2,
        generatedAt: "2026-11-23T22:34:13.299Z",
        generatedBy: "llm",
      },
    ],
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

test("原始 fixture 通过校验（确认测试底座本身合法）", () => {
  assert.deepEqual(fixture().errors, []);
});

test("当前仓库 data/ 通过校验", () => {
  const { errors } = validateDataset();
  assert.deepEqual(errors, []);
});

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

test("榜单分数与模型重算不一致会被拦下", () => {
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

test("索引指向不存在的日报文件会被拦下", () => {
  const { errors } = fixture((io) => {
    const index = io.read("reports/index.json");
    index.push({
      date: "2026-11-20",
      headline: "缺失的一期",
      itemCount: 1,
      generatedAt: "2026-11-19T22:00:00.000Z",
      generatedBy: "llm",
    });
    io.write("reports/index.json", index);
  });
  assert.ok(errors.some((error) => /缺少 data\/reports\/2026-11-20\.json/.test(error)), errors.join("\n"));
});

test("日报里的非 http 链接会被拦下", () => {
  const { errors } = fixture((io) => {
    const report = io.read("reports/2026-11-24.json");
    report.items[0].url = "javascript:alert(1)";
    io.write("reports/2026-11-24.json", report);
  });
  assert.ok(errors.some((error) => /items\.0\.url/.test(error)), errors.join("\n"));
});

test("topStoryIds 指向不存在的条目会被拦下", () => {
  const { errors } = fixture((io) => {
    const report = io.read("reports/2026-11-24.json");
    report.topStoryIds = ["不存在的-id"];
    io.write("reports/2026-11-24.json", report);
  });
  assert.ok(errors.some((error) => /topStoryIds/.test(error)), errors.join("\n"));
});

test("评分历史超出单次 ±3 分上限会被拦下", () => {
  const { errors } = fixture((io) => {
    const history = io.read("models-history.json");
    history.entries[0].changes = { coding: { from: 90, to: 99 } };
    io.write("models-history.json", history);
  });
  assert.ok(errors.some((error) => /超过上限/.test(error)), errors.join("\n"));
});

test("评分历史引用未知模型会被拦下", () => {
  const { errors } = fixture((io) => {
    const history = io.read("models-history.json");
    history.entries[0].modelId = "ghost-model";
    io.write("models-history.json", history);
  });
  assert.ok(errors.some((error) => /未知模型/.test(error)), errors.join("\n"));
});

test("评分历史证据不在近 8 天日报里只给警告，不阻断", () => {
  const { errors, warnings } = fixture((io) => {
    const history = io.read("models-history.json");
    history.entries[0].evidence = ["https://example.com/news/removed"];
    io.write("models-history.json", history);
  });
  assert.deepEqual(errors, []);
  assert.ok(warnings.some((warning) => /不在当前近 8 天日报中/.test(warning)), warnings.join("\n"));
});
