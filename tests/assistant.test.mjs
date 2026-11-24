import test from "node:test";
import assert from "node:assert/strict";
import {
  MAX_HISTORY_CONTENT_LENGTH,
  MAX_HISTORY_TOTAL_LENGTH,
  MAX_QUESTION_LENGTH,
  parseAssistantPayload,
} from "../src/lib/assistant-validation.ts";
import { rateLimit } from "../src/lib/assistant-rate-limit.ts";
import { ThinkFilter } from "../src/lib/assistant-stream.ts";

test("助手请求接受合法问题与最近六轮历史", () => {
  const history = Array.from({ length: 8 }, (_, index) => ({
    role: index % 2 ? "assistant" : "user",
    content: `第 ${index} 轮`,
  }));
  const result = parseAssistantPayload({ question: "今天看什么", history });
  assert.equal(result.ok, true);
  assert.equal(result.value.question, "今天看什么");
  assert.equal(result.value.history.length, 6);
  assert.equal(result.value.history[0].content, "第 2 轮");
});

test("助手请求拒绝空问题和超长问题", () => {
  assert.equal(parseAssistantPayload({ question: " " }).ok, false);
  const result = parseAssistantPayload({ question: "a".repeat(MAX_QUESTION_LENGTH + 1) });
  assert.equal(result.ok, false);
  assert.match(result.error, /400/);
});

test("助手请求拒绝超长单轮和总历史", () => {
  const single = parseAssistantPayload({
    question: "问题",
    history: [{ role: "user", content: "a".repeat(MAX_HISTORY_CONTENT_LENGTH + 1) }],
  });
  assert.equal(single.ok, false);

  const total = parseAssistantPayload({
    question: "问题",
    history: [
      { role: "user", content: "a".repeat(4_001) },
      { role: "assistant", content: "b".repeat(4_001) },
    ],
  });
  assert.equal(total.ok, false);
  assert.ok(MAX_HISTORY_TOTAL_LENGTH < 8_002);
});

test("助手流过滤内部思考内容并保留跨片段标签", () => {
  const filter = new ThinkFilter();
  const output =
    filter.push("可见<thi") +
    filter.push("nk>内部推理</thi") +
    filter.push("nk>回答") +
    filter.finish();
  assert.equal(output, "可见回答");
});

test("助手流保留普通文本与多个思考块之后的内容", () => {
  const filter = new ThinkFilter();
  const output =
    filter.push("开头<think>第一段</think>中段") +
    filter.push("<think>第二段</think>结尾") +
    filter.finish();
  assert.equal(output, "开头中段结尾");
});

test("助手限流在窗口内拦截第七次请求", () => {
  const identity = `test-${Math.random()}`;
  for (let index = 0; index < 6; index += 1) {
    assert.equal(rateLimit(identity, 1_000).allowed, true);
  }
  const blocked = rateLimit(identity, 7_000);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.retryAfter, 54);
  assert.equal(rateLimit(identity, 61_001).allowed, true);
});
