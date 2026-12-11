import test from "node:test";
import assert from "node:assert/strict";
import { evaluateFreshness } from "../scripts/check-freshness.mjs";

const now = Date.parse("2026-11-25T08:00:00.000Z");
const expectedDate = "2026-11-25";

function fixture(overrides = {}) {
  return {
    expectedDate,
    now,
    meta: {
      lastReportDate: expectedDate,
      lastRunAt: "2026-11-25T07:00:00.000Z",
      lastRun: { selected: 20, errors: 0, generatedBy: "llm" },
    },
    index: [{ date: expectedDate }],
    report: { date: expectedDate, generatedAt: "2026-11-25T07:00:00.000Z" },
    ...overrides,
  };
}

test("当天成功生成且来源健康时通过", () => {
  const result = evaluateFreshness(fixture());
  assert.equal(result.ok, true);
  assert.deepEqual(result.errors, []);
});

test("旧日报或索引不一致会失败", () => {
  const result = evaluateFreshness(fixture({
    meta: { lastReportDate: "2026-11-24", lastRunAt: "2026-11-24T07:00:00.000Z", lastRun: { selected: 20, errors: 0, generatedBy: "llm" } },
    index: [{ date: "2026-11-24" }],
    report: { date: "2026-11-24", generatedAt: "2026-11-24T07:00:00.000Z" },
  }));
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((message) => message.includes("lastReportDate")));
  assert.ok(result.errors.some((message) => message.includes("索引首项")));
});

test("超过新鲜度窗口会失败", () => {
  const result = evaluateFreshness(fixture({ maxAgeHours: 0.5 }));
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((message) => message.includes("超过 0.5 小时")));
});

test("少量来源错误只警告，超过阈值失败", () => {
  const warning = evaluateFreshness(fixture({
    meta: { lastReportDate: expectedDate, lastRunAt: "2026-11-25T07:00:00.000Z", lastRun: { selected: 20, errors: 1, generatedBy: "llm" } },
  }));
  assert.equal(warning.ok, true);
  assert.equal(warning.warnings.length, 1);

  const failed = evaluateFreshness(fixture({
    maxSourceErrors: 1,
    meta: { lastReportDate: expectedDate, lastRunAt: "2026-11-25T07:00:00.000Z", lastRun: { selected: 20, errors: 2, generatedBy: "llm" } },
  }));
  assert.equal(failed.ok, false);
  assert.ok(failed.errors.some((message) => message.includes("来源错误 2 个")));
});

test("计划发布默认拒绝降级摘录，显式允许后才通过", () => {
  const input = fixture({
    meta: { lastReportDate: expectedDate, lastRunAt: "2026-11-25T07:00:00.000Z", lastRun: { selected: 20, errors: 0, generatedBy: "fallback" } },
  });
  assert.equal(evaluateFreshness(input).ok, false);
  assert.equal(evaluateFreshness({ ...input, allowFallback: true }).ok, true);
});

test("空条目、缺失报告和未来时间都会失败", () => {
  const empty = evaluateFreshness(fixture({
    meta: { lastReportDate: expectedDate, lastRunAt: "2026-11-25T07:00:00.000Z", lastRun: { selected: 0, errors: 0, generatedBy: "llm" } },
    report: null,
  }));
  assert.equal(empty.ok, false);
  assert.ok(empty.errors.some((message) => message.includes("没有产出有效条目")));
  assert.ok(empty.errors.some((message) => message.includes("缺失或日期不匹配")));

  const future = evaluateFreshness(fixture({
    meta: { lastReportDate: expectedDate, lastRunAt: "2026-11-25T09:00:00.000Z", lastRun: { selected: 20, errors: 0, generatedBy: "llm" } },
    report: { date: expectedDate, generatedAt: "2026-11-25T09:00:00.000Z" },
  }));
  assert.equal(future.ok, false);
  assert.ok(future.errors.some((message) => message.includes("未来时间")));
});

test("meta 记 llm 但日报本体是 fallback 时仍拒绝，且标记不一致报错", () => {
  const input = fixture({
    index: [{ date: expectedDate, generatedBy: "fallback" }],
    report: { date: expectedDate, generatedAt: "2026-11-25T07:00:00.000Z", generatedBy: "fallback" },
  });
  const result = evaluateFreshness(input);
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((message) => message.includes("generatedBy 三处不一致")));
  assert.ok(result.errors.some((message) => message.includes("降级摘录")));
  // 显式允许摘录也不能掩盖标记错位。
  assert.equal(evaluateFreshness({ ...input, allowFallback: true }).ok, false);
});

test("未知 generatedBy 报错，三处一致的 fallback 显式允许后通过", () => {
  const unknown = evaluateFreshness(fixture({
    report: { date: expectedDate, generatedAt: "2026-11-25T07:00:00.000Z", generatedBy: "manual" },
  }));
  assert.equal(unknown.ok, false);
  assert.ok(unknown.errors.some((message) => message.includes("应为 llm 或 fallback")));

  const consistent = fixture({
    meta: { lastReportDate: expectedDate, lastRunAt: "2026-11-25T07:00:00.000Z", lastRun: { selected: 20, errors: 0, generatedBy: "fallback" } },
    index: [{ date: expectedDate, generatedBy: "fallback" }],
    report: { date: expectedDate, generatedAt: "2026-11-25T07:00:00.000Z", generatedBy: "fallback" },
  });
  assert.equal(evaluateFreshness({ ...consistent, allowFallback: true }).ok, true);
});

test("当天日报缺失且降级时给出可执行的下一步提示", () => {
  const result = evaluateFreshness(fixture({
    meta: { lastReportDate: "2026-11-24", lastRunAt: "2026-11-24T07:00:00.000Z", lastRun: { selected: 20, errors: 0, generatedBy: "fallback" } },
    index: [{ date: "2026-11-24", generatedBy: "fallback" }],
    report: null,
  }));
  assert.equal(result.ok, false);
  assert.ok(result.hints.some((message) => message.includes("Daily AI Report")));
  assert.ok(result.hints.some((message) => message.includes("LLM_API_KEY")));
  assert.deepEqual(evaluateFreshness(fixture()).hints, []);
});
