import test from "node:test";
import assert from "node:assert/strict";
import { refreshRateLimit } from "../src/lib/assistant-rate-limit.ts";
import { isRefreshRequest } from "../src/lib/refresh-intent.ts";
import { getLocalRefreshJob, startLocalRefresh } from "../src/lib/refresh-jobs.ts";

test("助手能识别直接的日报更新指令", () => {
  for (const text of ["更新今天的 AI 日报", "刷新今日日报", "重新生成今天的ai日报", "重跑日报"]) {
    assert.equal(isRefreshRequest(text), true, text);
  }
});

test("助手不会把询问方法或普通日报问题当成更新指令", () => {
  for (const text of ["怎么更新今天的 AI 日报", "今天日报讲了什么", "为什么页面没有刷新", "能不能更新日报"]) {
    assert.equal(isRefreshRequest(text), false, text);
  }
});

test("日报更新接口按身份限流", () => {
  const identity = `refresh-${Math.random()}`;
  assert.equal(refreshRateLimit(identity, 1_000).allowed, true);
  const blocked = refreshRateLimit(identity, 2_000);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.retryAfter, 599);
  assert.equal(refreshRateLimit(identity, 601_001).allowed, true);
});

test("本地更新任务进行中时拒绝重复触发，完成后写入完成状态", async () => {
  let release;
  const started = startLocalRefresh({
    date: "2026-11-25",
    runner: () => new Promise((resolve) => { release = resolve; }),
  });
  assert.equal(started.ok, true);
  await new Promise((resolve) => setImmediate(resolve));
  const duplicate = startLocalRefresh({ date: "2026-11-25", runner: async () => {} });
  assert.equal(duplicate.ok, false);

  release();
  for (let index = 0; index < 20; index += 1) {
    const job = getLocalRefreshJob(started.jobId);
    if (job?.status === "completed") {
      assert.equal(job.mode, "local");
      assert.equal(job.reportDate, "2026-11-25");
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  assert.fail("本地更新任务没有进入完成状态");
});

test("本地更新任务失败时返回通用错误，不泄露流水线日志", async () => {
  const original = console.error;
  console.error = () => {};
  try {
    const started = startLocalRefresh({
      date: "2026-11-25",
      runner: async () => { throw new Error("secret-token-from-log"); },
    });
    assert.equal(started.ok, true);
    for (let index = 0; index < 20; index += 1) {
      const job = getLocalRefreshJob(started.jobId);
      if (job?.status === "failed") {
        assert.match(job.error, /旧页面内容已保留/);
        assert.doesNotMatch(job.error, /secret-token/);
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
    assert.fail("本地更新任务没有进入失败状态");
  } finally {
    console.error = original;
  }
});
