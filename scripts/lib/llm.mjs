import { sleep, truncate } from "./utils.mjs";

const BASE_URL = (process.env.LLM_BASE_URL || "").replace(/\/+$/, "");
const API_KEY = process.env.LLM_API_KEY || "";
export const LLM_MODEL = process.env.LLM_MODEL || "bailu-2.8";

// 单次请求超时。上游偶发排队，给足余量；可用 LLM_TIMEOUT_MS 覆盖。
const REQUEST_TIMEOUT_MS = Number(process.env.LLM_TIMEOUT_MS || 180_000);

export function hasLLM() {
  return Boolean(BASE_URL && API_KEY);
}

export function llmLabel() {
  if (!hasLLM()) return "未配置（使用自动摘录模式）";
  // BASE_URL 配错（如漏写 https://）时不能在这里抛错把整条流水线打死：
  // 日志标签降级显示原文，真正的请求失败会走 fallback 摘录。
  try {
    return `${LLM_MODEL} @ ${new URL(BASE_URL).host}`;
  } catch {
    return `${LLM_MODEL} @ ${BASE_URL}（LLM_BASE_URL 不是合法 URL）`;
  }
}

export function extractJSON(text) {
  if (typeof text !== "string" || !text.trim()) {
    throw new Error("LLM 返回了空内容");
  }
  let raw = text.trim();
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) raw = fenced[1].trim();
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start === -1 || end <= start) {
    throw new Error(`LLM 响应中没有 JSON 对象：${truncate(raw, 160)}`);
  }
  const candidate = raw.slice(start, end + 1);
  try {
    return JSON.parse(candidate);
  } catch {
    return JSON.parse(candidate.replace(/,\s*([}\]])/g, "$1"));
  }
}

/**
 * Call an OpenAI-compatible chat completion endpoint and parse a JSON object.
 */
export async function chatJSON({ system, user, maxTokens = 6000, temperature = 0.2, label = "call" }) {
  if (!hasLLM()) {
    throw new Error("LLM 未配置：请设置 LLM_BASE_URL / LLM_API_KEY");
  }
  const endpoint = BASE_URL.endsWith("/chat/completions") ? BASE_URL : `${BASE_URL}/chat/completions`;
  const body = {
    model: LLM_MODEL,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    temperature,
    max_tokens: maxTokens,
  };

  let lastError;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    const startedAt = Date.now();
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${API_KEY}`,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      const text = await response.text();
      if (!response.ok) {
        const error = new Error(`LLM HTTP ${response.status}：${truncate(text, 300)}`);
        error.retryable = response.status === 429 || response.status >= 500;
        throw error;
      }
      const json = JSON.parse(text);
      const message = json.choices?.[0]?.message;
      const content = message?.content || message?.reasoning_content || "";
      const usage = json.usage || {};
      const seconds = ((Date.now() - startedAt) / 1000).toFixed(1);
      console.log(
        `[llm:${label}] ok ${seconds}s · tokens ${usage.total_tokens ?? "?"} (in ${usage.prompt_tokens ?? "?"} / out ${usage.completion_tokens ?? "?"})`,
      );
      return extractJSON(content);
    } catch (error) {
      lastError = error;
      // 超时不重试：单次已等待 REQUEST_TIMEOUT_MS，重试只会把整批拖到 job 超时。
      const timedOut = error.name === "AbortError";
      if (timedOut) error.message = `LLM 请求超过 ${REQUEST_TIMEOUT_MS / 1000}s 未返回`;
      const retryable = !timedOut && error.retryable !== false;
      if (attempt < 3 && retryable) {
        const wait = attempt * 2500;
        console.warn(`[llm:${label}] attempt ${attempt} failed: ${error.message}. retry in ${wait}ms`);
        await sleep(wait);
      } else {
        break;
      }
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError;
}
