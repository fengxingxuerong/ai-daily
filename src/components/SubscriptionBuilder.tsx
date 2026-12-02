"use client";

import { useEffect, useMemo, useState } from "react";
import type { LibraryItem } from "@/lib/types";
import type { NewsQuery } from "@/lib/news-query";

type Facets = { categories: { name: string; count: number }[]; sources: { name: string; count: number }[] };
type Preview = { total: number; items: LibraryItem[] };

export function SubscriptionBuilder({ facets, siteUrl, initial }: { facets: Facets; siteUrl: string; initial: NewsQuery }) {
  const [filters, setFilters] = useState({ q: initial.q || "", source: initial.source || "", category: initial.category || "", include: initial.include || "", exclude: initial.exclude || "", days: String(initial.days || 0) });
  const [format, setFormat] = useState("xml");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [api, setApi] = useState("/api/v1/daily/latest.json");
  const [apiResult, setApiResult] = useState("");
  const [apiLoading, setApiLoading] = useState(false);
  const [apiTruncated, setApiTruncated] = useState(false);
  const params = useMemo(() => {
    const value = new URLSearchParams();
    for (const [key, text] of Object.entries(filters)) if (text.trim() && text !== "0") value.set(key, text.trim());
    return value.toString();
  }, [filters]);
  const feedPath = `/feeds/items.${format}${params ? `?${params}` : ""}`;
  const feedUrl = `${siteUrl}${feedPath}`;
  const apiPath = api === "current" ? `/api/v1/items.json?${params}&limit=3` : api;

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError("");
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/v1/items.json?${params}&limit=3`, { signal: controller.signal });
        if (!response.ok) throw new Error("预览暂时不可用，请稍后重试。");
        setPreview(await response.json());
      } catch (error) {
        if (!controller.signal.aborted) setError(error instanceof Error ? error.message : "预览加载失败");
      } finally { if (!controller.signal.aborted) setLoading(false); }
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [params]);

  const update = (key: keyof typeof filters, value: string) => { setFilters((current) => ({ ...current, [key]: value })); setNotice(""); setApiResult(""); setApiTruncated(false); };

  return <>
    <div className="subscription-grid">
      <section className="subscription-settings" aria-labelledby="subscription-settings-title">
        <h2 id="subscription-settings-title">只订阅你关心的</h2>
        <p>每条资讯独立推送。留空表示不限制，关键词之间用逗号分隔。</p>
        <div className="subscription-fields">
          <label>搜索词<input className="feed-control" maxLength={100} value={filters.q} onChange={(event) => update("q", event.target.value)} placeholder="匹配标题、摘要、标签" /></label>
          <label>订阅分类<select className="feed-control" value={filters.category} onChange={(event) => update("category", event.target.value)}><option value="">全部分类</option>{facets.categories.map(({ name }) => <option key={name} value={name}>{name}</option>)}</select></label>
          <label>订阅来源<select className="feed-control" value={filters.source} onChange={(event) => update("source", event.target.value)}><option value="">全部来源</option>{facets.sources.map(({ name }) => <option key={name} value={name}>{name}</option>)}</select></label>
          <label>时间范围<select className="feed-control" value={filters.days} onChange={(event) => update("days", event.target.value)}><option value="0">最近归档，不限天数</option><option value="1">最近 1 天</option><option value="7">最近 7 天</option><option value="30">最近 30 天</option></select></label>
          <label>包含任一关键词<input className="feed-control" maxLength={300} value={filters.include} onChange={(event) => update("include", event.target.value)} placeholder="Agent, Claude, 开源" /></label>
          <label>排除关键词<input className="feed-control" maxLength={300} value={filters.exclude} onChange={(event) => update("exclude", event.target.value)} placeholder="融资, 招聘" /></label>
        </div>
        <div className="reading-switch" role="group" aria-label="订阅格式">{[["xml", "RSS 2.0"], ["json", "JSON Feed"]].map(([value, label]) => <button type="button" key={value} aria-pressed={format === value} onClick={() => { setFormat(value); setNotice(""); }}>{label}</button>)}</div>
        <label className="subscription-url-label">订阅地址<input className="feed-control mono" aria-label="订阅地址" value={feedUrl} readOnly onFocus={(event) => event.target.select()} /></label>
        <div className="subscription-actions">
          <button type="button" className="edition-read-link" onClick={async () => {
            try { await navigator.clipboard.writeText(feedUrl); setNotice("订阅地址已复制，可粘贴到阅读器。"); }
            catch { setNotice("复制未成功，请选中上方地址手动复制。"); }
          }}>复制订阅地址</button>
          <a href={feedPath} className="text-control" target="_blank" rel="noreferrer">打开订阅源</a>
        </div>
        <p className="action-notice" role="status">{notice}</p>
      </section>
      <section className="subscription-preview" aria-labelledby="subscription-preview-title" aria-busy={loading}>
        <h2 id="subscription-preview-title">内容预览</h2>
        <p aria-live="polite">{loading ? "正在筛选归档…" : error || `${preview?.total || 0} 条匹配 · 预览前 3 条`}</p>
        {!loading && !error && preview?.items.map((item) => <article key={item.key}>
          <span className="mono preview-meta">{item.date} · {item.sourceName} · {item.category}</span>
          <h3><a href={item.url} target="_blank" rel="noreferrer">{item.title}</a></h3><p>{item.summary}</p>
        </article>)}
        {!loading && !error && !preview?.items.length ? <div className="feed-empty">没有匹配内容。试试扩大时间范围或减少关键词。</div> : null}
        <p className="subscription-footnote">筛选基于最近 60 期公开归档。已读与收藏只保存在浏览器，不会加入订阅链接。</p>
      </section>
    </div>
    <section className="api-workbench" aria-labelledby="api-workbench-title">
      <h2 id="api-workbench-title">开放数据，接进你的工作流</h2>
      <p>无需 Key，只读公开数据。可供脚本、自动化流程与 MCP 客户端使用。</p>
      <div className="api-explorer-controls"><label>接口示例<select className="feed-control" value={api} onChange={(event) => { setApi(event.target.value); setApiResult(""); setApiTruncated(false); }}>
        {[["/api/v1/daily/latest.json", "最新日报"], ["/api/v1/reports.json?limit=10", "归档列表与分页"], ["/api/v1/facets.json", "分类、来源与标签"], ["/api/v1/models.json", "可追溯模型成绩"], ["/api/v1/leaderboard.json", "独立评测榜单"], ["/api/v1/trends.json", "七日话题趋势"], ["/api/v1/events.json", "事件与证据"], ["current", "当前订阅条件"]].map(([path, label]) => <option key={path} value={path}>{label}</option>)}
      </select></label><button type="button" className="edition-read-link" disabled={apiLoading} onClick={async () => {
        setApiLoading(true);
        try { const response = await fetch(apiPath); if (!response.ok) throw new Error(`请求失败（${response.status}）`); const text = JSON.stringify(await response.json(), null, 2); setApiResult(text.slice(0, 8000)); setApiTruncated(text.length > 8000); }
        catch (error) { setApiResult(error instanceof Error ? error.message : "请求失败，请稍后重试"); }
        finally { setApiLoading(false); }
      }}>{apiLoading ? "请求中…" : "运行接口示例"}</button></div>
      <code className="api-request">GET {apiPath}</code>
      {apiResult ? <pre className="api-response" tabIndex={0} aria-label="接口响应">{apiResult}</pre> : null}
      {apiTruncated ? <p className="subscription-footnote">当前为截取预览。<a href={apiPath} target="_blank" rel="noreferrer" className="underline">打开完整 JSON 响应</a></p> : null}
      <div className="api-reference-links"><a href="/openapi-v1.json">OpenAPI 3.1</a><a href="/llms.txt">Agent 接入说明</a><a href="/api/mcp">MCP 工具目录</a><a href="/api/v1/daily/latest.md">最新日报 Markdown</a></div>
      <p className="subscription-footnote">MCP 地址：<code>{siteUrl}/api/mcp</code>。通过 POST 调用 initialize、tools/list 与 tools/call。</p>
    </section>
  </>;
}
