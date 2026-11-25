import { NextResponse } from "next/server";
import {
  ASSISTANT_SYSTEM_PROMPT,
  assistantConfig,
  assistantProviders,
  buildSiteContext,
  publicAssistantProviders,
} from "@/lib/assistant";
import { parseAssistantPayload } from "@/lib/assistant-validation";
import { rateLimitAsync } from "@/lib/assistant-rate-limit";
import { ThinkFilter } from "@/lib/assistant-stream";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

type ChatMessage = { role: string; content: string };

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0 Safari/537.36 AIDailyBot/0.1";

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

async function nonStreamingChat({
  base,
  key,
  model,
  messages,
}: {
  base: string;
  key: string;
  model: string;
  messages: ChatMessage[];
}) {
  const endpoint = base.endsWith("/chat/completions") ? base : `${base}/chat/completions`;
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 22_000);
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${key}`, "user-agent": USER_AGENT },
      body: JSON.stringify({ model, messages, temperature: 0.3, max_tokens: 1400, stream: false }),
      signal: abort.signal,
    });
    if (!response.ok) throw new Error(`模型接口返回 ${response.status}`);
    const json = (await response.json()) as { choices?: { message?: { content?: string } }[] };
    const content = json.choices?.[0]?.message?.content?.trim();
    if (!content) throw new Error("模型没有返回内容");
    const filter = new ThinkFilter();
    return `${filter.push(content)}${filter.finish()}`;
  } finally {
    clearTimeout(timer);
  }
}

function eventStream(answer: string) {
  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode(`data: ${JSON.stringify({ delta: answer })}\n\n`));
      controller.enqueue(encoder.encode("data: [DONE]\n\n"));
      controller.close();
    },
  });
}

async function streamChat({
  base,
  key,
  model,
  messages,
}: {
  base: string;
  key: string;
  model: string;
  messages: ChatMessage[];
}) {
  const endpoint = base.endsWith("/chat/completions") ? base : `${base}/chat/completions`;
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 30_000);
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${key}`, "user-agent": USER_AGENT },
    body: JSON.stringify({ model, messages, temperature: 0.3, max_tokens: 1400, stream: true }),
    signal: abort.signal,
  });

  if (!response.ok) {
    clearTimeout(timer);
    await response.body?.cancel();
    throw new Error(`模型接口返回 ${response.status}`);
  }
  if (!response.body) {
    clearTimeout(timer);
    throw new Error("模型接口没有返回数据流");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let cancelled = false;

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      let buffer = "";
      let received = false;
      const thinkFilter = new ThinkFilter();

      const handleLine = (rawLine: string) => {
        const line = rawLine.trimEnd();
        if (!line.startsWith("data:")) return false;
        const data = line.slice(5).trim();
        if (!data || data === "[DONE]") return data === "[DONE]";

        const json = JSON.parse(data) as {
          choices?: { delta?: { content?: string }; text?: string; message?: { content?: string } }[];
          error?: { message?: string };
        };
        if (json.error) throw new Error("模型流式响应错误");
        const delta = json.choices?.[0]?.delta?.content || json.choices?.[0]?.text || json.choices?.[0]?.message?.content;
        if (typeof delta === "string" && delta) {
          const visible = thinkFilter.push(delta);
          if (visible) {
            received = true;
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({ delta: visible })}\n\n`));
          }
        }
        return false;
      };

      try {
        stream: while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          let newline = buffer.indexOf("\n");
          while (newline >= 0) {
            const line = buffer.slice(0, newline);
            buffer = buffer.slice(newline + 1);
            if (handleLine(line)) break stream;
            newline = buffer.indexOf("\n");
          }
        }
        buffer += decoder.decode();
        if (buffer.trim()) handleLine(buffer);
        const tail = thinkFilter.finish();
        if (tail) {
          received = true;
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ delta: tail })}\n\n`));
        }
        if (!received) throw new Error("模型没有返回内容");
        controller.enqueue(encoder.encode("data: [DONE]\n\n"));
      } catch (error) {
        if (!cancelled) {
          if (!received) {
            try {
              const answer = await nonStreamingChat({ base, key, model, messages });
              if (answer) {
                received = true;
                controller.enqueue(encoder.encode(`data: ${JSON.stringify({ delta: answer })}\n\n`));
              }
            } catch {
              received = false;
            }
          }
          if (!received) {
            const message = /abort|timeout/i.test(errorMessage(error)) ? "模型响应超时，请重试。" : "模型响应中断，请重试。";
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({ error: message })}\n\n`));
          }
          controller.enqueue(encoder.encode("data: [DONE]\n\n"));
        }
      } finally {
        clearTimeout(timer);
        if (!cancelled) controller.close();
      }
    },
    cancel() {
      cancelled = true;
      abort.abort();
      clearTimeout(timer);
      void reader.cancel();
    },
  });
}

export async function GET() {
  const providers = publicAssistantProviders();
  const defaultProvider = providers.find((provider) => provider.ready)?.id || providers[0]?.id || null;
  return NextResponse.json({ ok: true, providers, defaultProvider });
}

function isSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return NextResponse.json({ ok: false, error: "请求来源不受支持。" }, { status: 403 });
  const identity =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "local";
  const limit = await rateLimitAsync(identity);
  if (!limit.allowed) {
    if (limit.unavailable) return NextResponse.json({ ok: false, error: "助手限流服务暂不可用，请稍后重试。" }, { status: 503 });
    return NextResponse.json({ ok: false, error: `问得有点快，${limit.retryAfter} 秒后再试。` }, { status: 429 });
  }

  let rawPayload: unknown;
  try {
    rawPayload = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "请求格式不对。" }, { status: 400 });
  }

  const parsed = parseAssistantPayload(rawPayload);
  if (!parsed.ok) return NextResponse.json({ ok: false, error: parsed.error }, { status: 400 });

  if (parsed.value.provider && !assistantProviders().some((provider) => provider.id === parsed.value.provider)) {
    return NextResponse.json({ ok: false, error: "所选助手线路不存在。" }, { status: 400 });
  }
  const config = assistantConfig(parsed.value.provider);
  if (!config?.ready) {
    return NextResponse.json(
      { ok: false, error: "所选助手线路尚未配置完整。", missing: config?.missing || [] },
      { status: 503 },
    );
  }

  const messages: ChatMessage[] = [
    { role: "system", content: `${ASSISTANT_SYSTEM_PROMPT}\n\n---\n\n以下是本站当前数据：\n\n${buildSiteContext()}` },
    ...parsed.value.history,
    { role: "user", content: parsed.value.question },
  ];

  try {
    const stream = await streamChat({
      base: config.base,
      key: config.key,
      model: config.model,
      messages,
    });
    return new Response(stream, {
      headers: {
        "content-type": "text/event-stream; charset=utf-8",
        "cache-control": "no-cache, no-transform",
        connection: "keep-alive",
        "x-accel-buffering": "no",
      },
    });
  } catch (error) {
    console.error("[assistant:stream]", errorMessage(error));
    try {
      const answer = await nonStreamingChat({
        base: config.base,
        key: config.key,
        model: config.model,
        messages,
      });
      if (!answer) throw new Error("模型没有返回内容");
      return new Response(eventStream(answer), {
        headers: {
          "content-type": "text/event-stream; charset=utf-8",
          "cache-control": "no-cache, no-transform",
          connection: "keep-alive",
          "x-accel-buffering": "no",
        },
      });
    } catch (fallbackError) {
      console.error("[assistant:fallback]", errorMessage(fallbackError));
      return NextResponse.json({ ok: false, error: "助手暂时不可用，稍后重试。" }, { status: 502 });
    }
  }
}
