import test from "node:test";
import assert from "node:assert/strict";
import { DIMENSIONS, SCORE_KEYS, buildBoard, buildBoards, computeOverall, withOverall } from "../scripts/lib/leaderboard.mjs";
import { readFileSync } from "node:fs";
import path from "node:path";
import { ROOT } from "../scripts/lib/utils.mjs";

const config = JSON.parse(readFileSync(path.join(ROOT, "data", "config.json"), "utf8"));
const modelsDoc = JSON.parse(readFileSync(path.join(ROOT, "data", "models.json"), "utf8"));

function model(id, scores, overrides = {}) {
  const base = Object.fromEntries(SCORE_KEYS.map((key) => [key, 0]));
  return {
    id,
    name: id.toUpperCase(),
    vendor: "V",
    country: "US",
    releaseDate: "2026-01-01",
    contextWindow: 128000,
    price: { input: 1, output: 2 },
    openSource: false,
    scores: { ...base, ...scores },
    trend: 0,
    ...overrides,
  };
}

test("config.json 的八维权重和为 1", () => {
  const sum = SCORE_KEYS.reduce((total, key) => total + (config.weights[key] || 0), 0);
  assert.ok(Math.abs(sum - 1) < 0.001, `权重和为 ${sum}`);
});

test("computeOverall：八维全 100 时综合分为 100", () => {
  const full = Object.fromEntries(SCORE_KEYS.map((key) => [key, 100]));
  assert.equal(computeOverall(full, config.weights), 100);
});

test("computeOverall：按权重加权，保留一位小数", () => {
  const scores = Object.fromEntries(SCORE_KEYS.map((key) => [key, 0]));
  scores.coding = 100; // 权重 0.18
  scores.value = 50; // 权重 0.09
  assert.equal(computeOverall(scores, config.weights), 22.5);
});

test("computeOverall：缺维度当 0 处理，不抛错", () => {
  assert.equal(computeOverall({ coding: 100 }, config.weights), 18);
});

test("withOverall：按综合分降序，并写入 overall 字段", () => {
  const result = withOverall(
    [model("low", { coding: 50 }), model("high", { coding: 90 }), model("mid", { coding: 70 })],
    config.weights,
  );
  assert.deepEqual(result.map((entry) => entry.id), ["high", "mid", "low"]);
  assert.equal(result[0].overall, computeOverall(result[0].scores, config.weights));
});

test("withOverall：不改动传入对象", () => {
  const source = [model("a", { coding: 80 })];
  const result = withOverall(source, config.weights);
  assert.equal(source[0].overall, undefined);
  assert.notEqual(result[0], source[0]);
});

test("buildBoard：rank 从 1 连续递增，同分时按综合分再排", () => {
  const rows = buildBoard(
    withOverall([model("a", { coding: 80 }), model("b", { coding: 80 }), model("c", { coding: 40 })], config.weights),
    "coding",
  );
  assert.deepEqual(rows.map((row) => row.rank), [1, 2, 3]);
  assert.deepEqual(rows.map((row) => row.score), [80, 80, 40]);
});

test("buildBoard：overall 维度带 trend，单维度不带", () => {
  const rows = withOverall([model("a", { coding: 80 }, { trend: 2.4 })], config.weights);
  assert.equal(buildBoard(rows, "overall")[0].trend, 2.4);
  assert.equal(buildBoard(rows, "coding")[0].trend, 0);
});

test("buildBoards：九个视角齐全，每个维度都覆盖全部模型", () => {
  const rows = withOverall(modelsDoc.models, config.weights);
  const boards = buildBoards(rows);
  assert.equal(DIMENSIONS.length, 9);
  for (const dimension of DIMENSIONS) {
    const board = boards[dimension.key];
    assert.ok(Array.isArray(board), `${dimension.key} 缺失`);
    assert.equal(board.length, modelsDoc.models.length);
    assert.equal(new Set(board.map((row) => row.id)).size, modelsDoc.models.length);
  }
});

test("buildBoards：overall 列表按综合分降序", () => {
  const boards = buildBoards(withOverall(modelsDoc.models, config.weights));
  const scores = boards.overall.map((row) => row.score);
  assert.deepEqual(scores, [...scores].sort((a, b) => b - a));
});
