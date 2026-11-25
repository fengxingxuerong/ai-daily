import test from "node:test";
import assert from "node:assert/strict";
import {
  MAX_HISTORY_CONTENT_LENGTH,
  MAX_HISTORY_TOTAL_LENGTH,
  MAX_QUESTION_LENGTH,
  parseAssistantPayload,
} from "../src/lib/assistant-validation.ts";
import { rateLimit, rateLimitAsync, redisRateLimit } from "../src/lib/assistant-rate-limit.ts";
import { ThinkFilter } from "../src/lib/assistant-stream.ts";
import { assistantConfig, assistantProviders, publicAssistantProviders } from "../src/lib/assistant-providers.ts";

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

test("助手请求接受所选线路并拒绝非法线路编号", () => {
  const accepted = parseAssistantPayload({ question: "今天看什么", provider: "secondary" });
  assert.equal(accepted.ok, true);
  assert.equal(accepted.value.provider, "secondary");
  assert.equal(parseAssistantPayload({ question: "今天看什么", provider: "../../secret" }).ok, false);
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

test("Redis 持久化限流按窗口与阈值返回结果", async () => {
  const requests = [];
  let count = 0;
  const fetchImpl = async (_url, init) => {
    requests.push({ url: _url, init });
    count += 1;
    return new Response(JSON.stringify({ result: [count, count > 2 ? 17 : 42] }), { status: 200 });
  };
  const config = { url: "https://redis.example.com", token: "test-token" };
  const rule = { key: "ai-daily:test", windowSeconds: 60, limit: 2 };
  assert.deepEqual(await redisRateLimit(config, rule, fetchImpl), { allowed: true, retryAfter: 0 });
  assert.equal((await redisRateLimit(config, rule, fetchImpl)).allowed, true);
  assert.deepEqual(await redisRateLimit(config, rule, fetchImpl), { allowed: false, retryAfter: 17 });
  const command = JSON.parse(requests[0].init.body);
  assert.equal(command[0], "EVAL");
  assert.equal(command[3], rule.key);
  assert.equal(command[4], "60");
  assert.equal(command[5], "2");
  assert.equal(requests[0].init.headers.authorization, "Bearer test-token");
});

test("Redis 响应异常时持久化限流函数报错，由调用方失败关闭", async () => {
  const fetchImpl = async () => new Response(JSON.stringify({ result: "invalid" }), { status: 200 });
  await assert.rejects(
    redisRateLimit({ url: "https://redis.example.com", token: "test-token" }, { key: "k", windowSeconds: 60, limit: 1 }, fetchImpl),
    /无效的限流结果/,
  );
  const httpFailure = async () => new Response("down", { status: 503 });
  await assert.rejects(
    redisRateLimit({ url: "https://redis.example.com", token: "test-token" }, { key: "k", windowSeconds: 60, limit: 1 }, httpFailure),
    /Redis HTTP 503/,
  );
  const nullTtl = async () => new Response(JSON.stringify({ result: [1, null] }), { status: 200 });
  await assert.rejects(
    redisRateLimit({ url: "https://redis.example.com", token: "test-token" }, { key: "k", windowSeconds: 60, limit: 1 }, nullTtl),
    /无效的限流结果/,
  );
});

test("生产环境未配置持久化限流时失败关闭，本地保留内存限流", async () => {
  const names = ["UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN", "KV_REST_API_URL", "KV_REST_API_TOKEN", "VERCEL"];
  const previous = Object.fromEntries(names.map((name) => [name, process.env[name]]));
  try {
    for (const name of names) delete process.env[name];
    assert.equal((await rateLimitAsync(`local-${Math.random()}`)).allowed, true);
    process.env.VERCEL = "1";
    const blocked = await rateLimitAsync(`prod-${Math.random()}`);
    assert.equal(blocked.allowed, false);
    assert.equal(blocked.unavailable, true);
  } finally {
    for (const name of names) {
      if (previous[name] === undefined) delete process.env[name];
      else process.env[name] = previous[name];
    }
  }
});

test("第二条 Key 可继承默认地址与模型，公开配置不泄露密钥", () => {
  const names = ["LLM_BASE_URL", "LLM_API_KEY", "LLM_MODEL", "LLM_LABEL", "LLM_BASE_URL_2", "LLM_API_KEY_2", "LLM_MODEL_2", "LLM_LABEL_2"];
  const previous = Object.fromEntries(names.map((name) => [name, process.env[name]]));
  try {
    process.env.LLM_BASE_URL = "https://example.com/v1";
    process.env.LLM_API_KEY = "test-primary-key";
    process.env.LLM_MODEL = "test-model";
    delete process.env.LLM_LABEL;
    delete process.env.LLM_BASE_URL_2;
    delete process.env.LLM_API_KEY_2;
    delete process.env.LLM_MODEL_2;
    delete process.env.LLM_LABEL_2;
    assert.equal(assistantProviders().length, 1);

    process.env.LLM_API_KEY_2 = "test-secondary-key";
    const providers = assistantProviders();
    assert.equal(providers.length, 2);
    assert.equal(providers[1].base, "https://example.com/v1");
    assert.equal(providers[1].model, "test-model");
    assert.equal(assistantConfig("secondary").key, "test-secondary-key");
    assert.equal(publicAssistantProviders().some((provider) => "key" in provider), false);
  } finally {
    for (const name of names) {
      if (previous[name] === undefined) delete process.env[name];
      else process.env[name] = previous[name];
    }
  }
});
