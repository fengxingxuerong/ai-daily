"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { isRefreshRequest, type RefreshJobResponse } from "@/lib/refresh-intent";

type AssistantProvider = {
  id: string;
  label: string;
  model: string;
  base: string;
  ready: boolean;
  missing: string[];
};

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  provider?: string;
  pending?: boolean;
  failed?: boolean;
  stopped?: boolean;
};

const SUGGESTIONS = [
  "更新今天的 AI 日报",
  "今天最值得看的三条是什么？",
  "现在的模型榜谁领先？",
  "今天有哪些免费额度或白嫖资源？",
  "这个站是怎么自动更新的？",
];

function wait(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onAbort = () => {
      if (timer) clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    };
    timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

function refreshMessage(job: RefreshJobResponse) {
  if (job.status === "queued") return "更新任务已排队，等待执行…";
  if (job.status === "running") return "正在抓取来源、筛选并生成今天的日报…";
  if (job.status === "deploying") return "日报已生成，正在等待新版本上线…";
  if (job.status === "completed") {
    const detail = [job.headline, job.itemCount ? `${job.itemCount} 条精选` : null].filter(Boolean).join(" · ");
    return `今天的日报已更新${detail ? `：${detail}` : ""}。页面已刷新。`;
  }
  return job.error || "日报更新失败，旧页面内容已保留。";
}

export function Assistant() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [providers, setProviders] = useState<AssistantProvider[]>([]);
  const [providerId, setProviderId] = useState("");
  const [providersLoading, setProvidersLoading] = useState(true);

  const fabRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const close = useCallback(() => {
    abortRef.current?.abort();
    setOpen(false);
    requestAnimationFrame(() => fabRef.current?.focus());
  }, []);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/assistant", { cache: "no-store" })
      .then(async (response) => {
        const data = (await response.json()) as { providers?: AssistantProvider[]; defaultProvider?: string | null };
        if (!response.ok || !data.providers) return;
        if (cancelled) return;
        setProviders(data.providers);
        const stored = window.localStorage.getItem("ai-daily-assistant-provider") || "";
        const storedReady = data.providers.some((provider) => provider.id === stored && provider.ready);
        setProviderId(storedReady ? stored : data.defaultProvider || data.providers[0]?.id || "");
      })
      .catch(() => {
        if (!cancelled) setNotice("助手线路加载失败，请刷新重试。");
      })
      .finally(() => {
        if (!cancelled) setProvidersLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const node = logRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [messages, pending, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close, open]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const runRefresh = useCallback(
    async (next: Message[], reply: Message, abort: AbortController) => {
      const updateReply = (patch: Partial<Message>) => {
        setMessages((current) => current.map((message) => (message.id === reply.id ? { ...message, ...patch } : message)));
      };

      try {
        const started = await fetch("/api/assistant/refresh", { method: "POST", signal: abort.signal });
        const startData = (await started.json()) as RefreshJobResponse & { error?: string };
        if (!started.ok) throw new Error(startData.error || "更新任务启动失败。");

        let job: RefreshJobResponse = startData;
        let jobId = startData.jobId;
        const deadline = Date.now() + 25 * 60_000;
        updateReply({ content: refreshMessage(job), pending: true });

        while (job.status !== "completed" && job.status !== "failed") {
          if (Date.now() > deadline) throw new Error("更新等待超时，任务可能仍在后台执行。");
          await wait(3_000, abort.signal);
          const response = await fetch(`/api/assistant/refresh?jobId=${encodeURIComponent(jobId)}`, {
            signal: abort.signal,
            cache: "no-store",
          });
          const data = (await response.json()) as RefreshJobResponse & { error?: string };
          if (!response.ok) throw new Error(data.error || "暂时无法读取更新状态。");
          job = data;
          jobId = data.jobId || jobId;
          updateReply({ content: refreshMessage(job), pending: job.status !== "completed" && job.status !== "failed" });
        }

        if (job.status === "failed") throw new Error(job.error || "日报更新失败。");
        router.refresh();
        updateReply({ content: refreshMessage(job), pending: false });
        setNotice("今天的日报已更新，页面已刷新。");
      } catch (error) {
        const aborted = abort.signal.aborted;
        const message = error instanceof Error ? error.message : "更新任务失败。";
        updateReply({
          content: aborted ? "已停止等待，更新任务仍可能在后台继续。" : message,
          pending: false,
          failed: !aborted,
          stopped: aborted,
        });
        if (!aborted) setNotice(message);
      } finally {
        setPending(false);
        abortRef.current = null;
      }
    },
    [router],
  );

  const send = useCallback(
    async (question: string) => {
      const text = question.trim();
      if (!text || pending) return;

      setNotice(null);
      setPending(true);
      setInput("");
      const history = messages.slice(-6);
      const next: Message[] = [...messages, { id: crypto.randomUUID(), role: "user", content: text }];
      const reply: Message = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: "",
        provider: providers.find((provider) => provider.id === providerId)?.label,
        pending: true,
      };
      setMessages([...next, reply]);

      const abort = new AbortController();
      abortRef.current = abort;
      if (isRefreshRequest(text)) {
        await runRefresh(next, reply, abort);
        return;
      }
      let answer = "";

      try {
        const response = await fetch("/api/assistant", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ question: text, history, ...(providerId ? { provider: providerId } : {}) }),
          signal: abort.signal,
        });
        if (!response.ok) {
          const data = (await response.json()) as { error?: string };
          throw new Error(data.error || "助手暂时不可用。");
        }
        if (!response.body) throw new Error("助手没有返回数据流。");

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let done = false;

        const updateReply = (patch: Partial<Message>) => {
          setMessages((current) => current.map((message) => (message.id === reply.id ? { ...message, ...patch } : message)));
        };

        while (!done) {
          const chunk = await reader.read();
          if (chunk.done) break;
          buffer += decoder.decode(chunk.value, { stream: true });
          let boundary = buffer.indexOf("\n\n");
          while (boundary >= 0) {
            const frame = buffer.slice(0, boundary);
            buffer = buffer.slice(boundary + 2);
            const dataLine = frame.split(/\r?\n/).find((line) => line.startsWith("data:"));
            if (dataLine) {
              const data = dataLine.slice(5).trim();
              if (data === "[DONE]") {
                done = true;
                break;
              }
              if (data) {
                const event = JSON.parse(data) as { delta?: string; error?: string };
                if (event.error) throw new Error(event.error);
                if (event.delta) {
                  answer += event.delta;
                  updateReply({ content: answer });
                }
              }
            }
            boundary = buffer.indexOf("\n\n");
          }
        }

        if (!done) throw new Error("连接中断，请重试。");
        if (!answer) throw new Error("助手没有返回内容，请重试。");
        updateReply({ content: answer, pending: false });
      } catch (error) {
        const aborted = abort.signal.aborted;
        const rawMessage = error instanceof Error ? error.message : "助手暂时不可用。";
        const message = /failed to fetch|networkerror|load failed/i.test(rawMessage)
          ? "连不上助手服务，请确认网站服务已启动后刷新重试。"
          : rawMessage;
        if (aborted) {
          setMessages((current) =>
            current.map((item) =>
              item.id === reply.id
                ? { ...item, content: answer || "已停止回答。", pending: false, stopped: true }
                : item,
            ),
          );
        } else {
          setMessages((current) =>
            current.map((item) =>
              item.id === reply.id
                ? { ...item, content: answer ? `${answer}\n\n${message}` : message, pending: false, failed: true }
                : item,
            ),
          );
          setNotice(message);
        }
      } finally {
        setPending(false);
        abortRef.current = null;
      }
    },
    [messages, pending, providerId, providers, runRefresh],
  );

  const stop = useCallback(() => abortRef.current?.abort(), []);

  return (
    <>
      <button
        ref={fabRef}
        type="button"
        className="assistant-fab"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls="site-assistant"
        aria-label={open ? "收起站内助手，问助手" : "打开站内助手，问助手"}
      >
        <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 9.9 9.9 0 0 1-3.3-.6L3 21l1.7-4.6a8.2 8.2 0 0 1-1.2-4.3 8.4 8.4 0 0 1 8.4-8.4A8.4 8.4 0 0 1 21 11.5Z" />
        </svg>
        <span className="assistant-fab-label">问助手</span>
      </button>

      {open ? (
        <section id="site-assistant" className="assistant-panel" role="dialog" aria-label="站内助手" aria-modal="false">
          <header className="assistant-head">
            <div>
              <p className="mono text-[9.5px] tracking-[0.18em] text-[var(--dim)]">SITE ASSISTANT</p>
              <h2 className="mt-1 text-[13.5px] font-semibold tracking-[-0.01em]">今天这期讲了什么</h2>
            </div>
            <button type="button" className="assistant-close" onClick={close} aria-label="关闭助手">
              <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </header>

          <div className="assistant-provider-row">
            <label htmlFor="assistant-provider">助手线路</label>
            <select
              id="assistant-provider"
              value={providerId}
              disabled={pending || providersLoading || !providers.length}
              onChange={(event) => {
                setProviderId(event.target.value);
                window.localStorage.setItem("ai-daily-assistant-provider", event.target.value);
                setNotice(null);
              }}
            >
              {providersLoading ? <option value="">加载中…</option> : null}
              {providers.map((provider) => (
                <option key={provider.id} value={provider.id} disabled={!provider.ready}>
                  {provider.label} · {provider.model}{provider.ready ? "" : "（未配置）"}
                </option>
              ))}
            </select>
            <span className="assistant-provider-model">{providers.find((provider) => provider.id === providerId)?.model || "未选择"}</span>
          </div>

          <div ref={logRef} className="assistant-log" aria-live="polite" aria-relevant="additions" aria-busy={pending}>
            {!messages.length ? (
              <div className="assistant-intro">
                <p>我可以解释今天的条目、模型榜和运行状态，也可以直接执行“更新今天的 AI 日报”。上方可切换助手线路；数据里没有的，我会直接说没有。</p>
                <p className="mt-2 text-[11px] leading-5 text-[var(--dim)]">你发来的问题与最近对话会提交到所选模型服务商；本页不持久保存对话，服务商留存策略以其为准。请勿发送 Key、密码或个人信息。</p>
                <div className="mt-3 flex flex-col gap-1.5">
                  {SUGGESTIONS.map((question) => (
                    <button key={question} type="button" className="assistant-suggest" onClick={() => send(question)} disabled={pending}>
                      {question}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {messages.map((message) => (
              <div key={message.id} className="assistant-msg" data-role={message.role}>
                <div
                  className="assistant-bubble"
                  data-failed={message.failed ? "true" : "false"}
                  data-stopped={message.stopped ? "true" : "false"}
                >
                  {message.content || (message.pending ? "正在思考…" : "")}
                </div>
                {message.role === "assistant" && message.provider ? <span className="assistant-message-provider">{message.provider}</span> : null}
              </div>
            ))}
          </div>

          <form
            className="assistant-form"
            onSubmit={(event) => {
              event.preventDefault();
              send(input);
            }}
          >
            <textarea
              ref={inputRef}
              className="assistant-input"
              rows={1}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  send(input);
                }
              }}
              placeholder="问今天有什么，或让我更新日报…"
              maxLength={400}
              aria-label="输入问题"
              disabled={pending}
            />
            {pending ? (
              <button type="button" className="assistant-stop" onClick={stop} aria-label="停止回答">
                <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="currentColor">
                  <rect x="6" y="6" width="12" height="12" rx="2" />
                </svg>
              </button>
            ) : (
              <button type="submit" className="assistant-send" disabled={!input.trim()} aria-label="发送">
                <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 12h14M13 6l6 6-6 6" />
                </svg>
              </button>
            )}
          </form>

          {notice ? <p className="assistant-notice">{notice}</p> : null}
        </section>
      ) : null}
    </>
  );
}
