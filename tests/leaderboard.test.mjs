import test from "node:test";
import assert from "node:assert/strict";
import { BENCHMARK_KEYS, DIMENSIONS, buildBoard, buildBoards, computeOverall, withBenchmarks } from "../scripts/lib/leaderboard.mjs";
import { readFileSync } from "node:fs";
import path from "node:path";
import { ROOT } from "../scripts/lib/utils.mjs";

const config = JSON.parse(readFileSync(path.join(ROOT, "data", "config.json"), "utf8"));
const modelsDoc = JSON.parse(readFileSync(path.join(ROOT, "data", "models.json"), "utf8"));

function metric(score) {
  return {
    score,
    raw: `${score}%`,
    benchmark: "FrontierCode-AA 2.0",
    version: "132 tasks · Stirrup · 3 runs",
    mode: "max",
    sourceType: "independent-evaluation",
    sourceUrl: "https://artificialanalysis.ai/example",
    sourceTitle: "Artificial Analysis",
    observedAt: "2026-11-25",
    retrievedAt: "2026-11-25",
  };
}

function model(id, benchmarks, overrides = {}) {
  return {
    id,
    name: id.toUpperCase(),
    vendor: "V",
    country: "US",
    releaseDate: "2026-01-01",
    contextWindow: 128000,
    price: { input: 1, output: 2 },
    openSource: false,
    benchmarks,
    updatedAt: "2026-11-25",
    ...overrides,
  };
}

function fullModel(id, score) {
  return model(id, {
    coding: metric(score),
    reasoning: { ...metric(score), benchmark: "HLE-Diamond" },
    toolUse: { ...metric(score), benchmark: "AutomationBench-AA" },
  });
}

test("config.json 的三项权重和为 1", () => {
  const sum = BENCHMARK_KEYS.reduce((total, key) => total + (config.weights[key] || 0), 0);
  assert.ok(Math.abs(sum - 1) < 0.001, `权重和为 ${sum}`);
});

test("computeOverall：三项全 100 时综合分为 100", () => {
  assert.equal(computeOverall(fullModel("full", 100), config.weights, config.overallMinCoverage), 100);
});

test("computeOverall：按公开权重加权", () => {
  const value = computeOverall(fullModel("full", 80), config.weights, config.overallMinCoverage);
  assert.equal(value, 80);
});

test("computeOverall：缺任一基准时返回 null，不按 0 补齐", () => {
  assert.equal(computeOverall(model("partial", { coding: metric(100) }), config.weights, config.overallMinCoverage), null);
});

test("withBenchmarks：完整覆盖模型排在前面并写入 coverage", () => {
  const result = withBenchmarks([model("partial", { coding: metric(99) }), fullModel("full", 70)], config.weights, config.overallMinCoverage);
  assert.deepEqual(result.map((entry) => entry.id), ["full", "partial"]);
  assert.equal(result[0].coverage, 1);
  assert.equal(result[1].coverage, 1 / 3);
});

test("buildBoard：单项榜排除缺失该基准的模型", () => {
  const rows = buildBoard(withBenchmarks([model("partial", { coding: metric(88) }), fullModel("full", 70)], config.weights, config.overallMinCoverage), "coding");
  assert.deepEqual(rows.map((row) => row.id), ["partial", "full"]);
  assert.deepEqual(rows.map((row) => row.score), [88, 70]);
});

test("buildBoards：四个视角齐全，综合榜只含完整覆盖模型", () => {
  const rows = withBenchmarks(modelsDoc.models, config.weights, config.overallMinCoverage);
  const boards = buildBoards(rows);
  assert.equal(DIMENSIONS.length, 4);
  for (const dimension of DIMENSIONS) assert.ok(Array.isArray(boards[dimension.key]), `${dimension.key} 缺失`);
  assert.equal(boards.overall.length, rows.filter((row) => row.overall !== null).length);
  assert.equal(boards.coding.length, rows.filter((row) => row.benchmarks.coding).length);
});

test("buildBoards：overall 列表按综合分降序", () => {
  const boards = buildBoards(withBenchmarks(modelsDoc.models, config.weights, config.overallMinCoverage));
  const scores = boards.overall.map((row) => row.score);
  assert.deepEqual(scores, [...scores].sort((a, b) => b - a));
});

test("排名模型三项齐全，未齐全型号进入 watchlist", () => {
  const expected = [
    "claude-fable-5-2",
    "deepseek-v4-1-flash-1017",
    "gemini-4-neon",
    "gpt-6-2-astra",
    "kimi-k3-1-pro",
    "qwen4-max",
  ];
  assert.deepEqual(modelsDoc.models.map((entry) => entry.id).sort(), expected);
  assert.deepEqual(modelsDoc.watchlist.map((entry) => entry.id).sort(), ["glm-5-4", "grok-4-7"]);
  for (const model of modelsDoc.models) {
    assert.equal(Object.keys(model.benchmarks).sort().join(","), "coding,reasoning,toolUse", model.id);
  }
});
