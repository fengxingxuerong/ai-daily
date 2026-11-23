import { sleep, truncate } from "./utils.mjs";

const BASE_URL = (process.env.LLM_BASE_URL || "").replace(/\/+$/, "");
const API_KEY = process.env.LLM_API_KEY || "";
export const LLM_MODEL = process.env.LLM_MODEL || "bailu-2.8";

export function hasLLM() {
  return Boolean(BASE_URL && API_KEY);
}

export function llmLabel() {
  return hasLLM() ? `${LLM_MODEL} @ ${new URL(BASE_URL).host}` : "未配置（使用自动摘录模式）";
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
    const timer = setTimeout(() => controller.abort(), 240000);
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
      const retryable = error.retryable !== false;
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
