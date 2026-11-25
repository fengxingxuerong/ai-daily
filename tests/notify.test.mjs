import test from "node:test";
import assert from "node:assert/strict";
import { buildNotification } from "../scripts/notify.mjs";

test("成功通知包含日报日期、头条、条数与阅读链接", () => {
  const result = buildNotification({
    status: "success",
    siteUrl: "https://example.com",
    meta: { lastRun: { selected: 21, errors: 1 } },
    index: [{ date: "2026-11-26", headline: "测试头条" }],
  });
  assert.equal(result.title, "测试头条");
  assert.match(result.text, /2026-11-26/);
  assert.match(result.text, /精选：21 条/);
  assert.match(result.text, /来源错误：1 个/);
  assert.equal(result.url, "https://example.com/archive/2026-11-26");
});

test("失败通知明确保留旧内容并链接运行记录", () => {
  const result = buildNotification({
    status: "failure",
    siteUrl: "https://example.com",
    runUrl: "https://github.com/example/ai-daily/actions/runs/1",
    meta: { lastReportDate: "2026-11-25" },
    index: [],
  });
  assert.equal(result.title, "AI 日报更新失败");
  assert.match(result.text, /旧内容已保留/);
  assert.match(result.text, /2026-11-25/);
  assert.equal(result.url, "https://github.com/example/ai-daily/actions/runs/1");
});
