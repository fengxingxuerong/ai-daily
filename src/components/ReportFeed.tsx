"use client";

import { useMemo, useState } from "react";
import type { ReportItem, LibraryItem } from "@/lib/types";
import { formatTime } from "@/lib/format";
import { queryLibraryItems } from "@/lib/news-query";
import { itemsMarkdown } from "@/lib/exports";
import { CategoryTag, SourceMark } from "./Badges";
import { useLibrary } from "./NewsLibrary";

const ALL = "全部";

type FeedItem = ReportItem & { date?: string; key?: string };

export function ReportFeed({ items, showFilters = true, date = "" }: { items: FeedItem[]; showFilters?: boolean; date?: string }) {
  const [active, setActive] = useState<string>(ALL);
  const [query, setQuery] = useState("");
  const [source, setSource] = useState(ALL);
  const [timeRange, setTimeRange] = useState("all");
  const [reading, setReading] = useState("all");
  const [sort, setSort] = useState<"importance" | "newest">("importance");
  const [undoKeys, setUndoKeys] = useState<string[]>([]);
  const { isBookmarked, isRead, markRead, toggleBookmark, state, setReadMany, setPreferences } = useLibrary();
  const preferences = state.preferences;
  const keyOf = (item: FeedItem) => item.key || `${item.date || date}:${item.id}`;

  const categories = useMemo(() => {
    const unique: string[] = [];
    for (const item of items) if (!unique.includes(item.category)) unique.push(item.category);
    return [ALL, ...unique];
  }, [items]);
  const sources = useMemo(() => [...new Set(items.map((item) => item.sourceName))].sort((a, b) => a.localeCompare(b, "zh-CN")), [items]);

  const filtered = useMemo(() => {
    const pool: LibraryItem[] = items.map((item) => ({ ...item, date: item.date || date, key: item.key || `${item.date || date}:${item.id}` }));
    return queryLibraryItems(pool, { q: query, category: active === ALL ? "" : active, source: source === ALL ? "" : source,
      days: timeRange === "all" ? 0 : Number(timeRange), include: preferences.include, exclude: preferences.exclude, sort, limit: 200,
    }).items.filter((item) => reading === "unread" ? !state.read.includes(item.key) : reading === "bookmarks" ? state.bookmarks.includes(item.key) : true);
  }, [active, date, items, query, source, timeRange, preferences.include, preferences.exclude, reading, sort, state.read, state.bookmarks]);

  const subscriptionParams = new URLSearchParams();
  if (query) subscriptionParams.set("q", query);
  if (source !== ALL) subscriptionParams.set("source", source);
  if (active !== ALL) subscriptionParams.set("category", active);
  if (preferences.include) subscriptionParams.set("include", preferences.include);
  if (preferences.exclude) subscriptionParams.set("exclude", preferences.exclude);
  if (timeRange !== "all") subscriptionParams.set("days", timeRange);

  const exportMarkdown = () => {
    const url = URL.createObjectURL(new Blob([itemsMarkdown(filtered, `AI 日报 · ${date || "阅读清单"}`)], { type: "text/markdown;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `ai-daily-${date || "selection"}.md`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const resetFilters = () => {
    setQuery(""); setSource(ALL); setActive(ALL); setTimeRange("all"); setReading("all");
    setPreferences({ include: "", exclude: "" });
  };

  const countFor = (category: string) =>
    category === ALL ? items.length : items.filter((item) => item.category === category).length;

  return (
    <div>
      {showFilters ? (
        <div className="feed-tools">
          <div className="feed-search-grid">
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜索标题、摘要、来源或标签…"
              aria-label="筛选资讯"
              className="feed-control"
            />
            <select value={source} onChange={(event) => setSource(event.target.value)} aria-label="按来源筛选" className="feed-control">
              <option value={ALL}>全部来源</option>
              {sources.map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
            <select value={timeRange} onChange={(event) => setTimeRange(event.target.value)} aria-label="按时间筛选" className="feed-control">
              <option value="all">全部时间</option>
              <option value="1">最近 1 天</option>
              <option value="3">最近 3 天</option>
              <option value="7">最近 7 天</option>
            </select>
          </div>
          <div className="no-scrollbar -mx-1 mt-2 flex items-center gap-2 overflow-x-auto px-1 py-2">
            {categories.map((category) => (
              <button
                key={category}
                type="button"
                className="chip"
                data-active={active === category}
                onClick={() => setActive(category)}
                aria-pressed={active === category}
              >
                {category}
                <span className="text-[9px]">{countFor(category)}</span>
              </button>
            ))}
          </div>
          <div className="feed-reading-tools">
            <div className="reading-switch" role="group" aria-label="阅读状态筛选">
              {[["all", "全部资讯"], ["unread", "未读"], ["bookmarks", "已收藏"]].map(([value, label]) => (
                <button key={value} type="button" aria-pressed={reading === value} onClick={() => setReading(value)}>{label}</button>
              ))}
            </div>
            <div className="feed-view-tools">
              <select value={sort} onChange={(event) => setSort(event.target.value as typeof sort)} aria-label="资讯排序" className="feed-control">
                <option value="importance">影响度优先</option><option value="newest">最新发布优先</option>
              </select>
              <button type="button" className="text-control" aria-pressed={preferences.density === "compact"} onClick={() => setPreferences({ density: preferences.density === "compact" ? "comfortable" : "compact" })}>紧凑阅读</button>
            </div>
          </div>
          <details className="feed-preferences">
            <summary>关注与排除{preferences.include || preferences.exclude ? " · 已启用" : ""}</summary>
            <div className="preference-grid">
              <label>关注关键词<input className="feed-control" value={preferences.include} maxLength={300} placeholder="例如 Agent, Claude；匹配任一词" onChange={(event) => setPreferences({ include: event.target.value })} /></label>
              <label>排除关键词<input className="feed-control" value={preferences.exclude} maxLength={300} placeholder="例如 融资, 招聘；命中即隐藏" onChange={(event) => setPreferences({ exclude: event.target.value })} /></label>
            </div>
            <p>用逗号分隔；只在当前浏览器保存，可随阅读记录导出。</p>
          </details>
        </div>
      ) : null}

      {showFilters ? <div className="feed-actions">
        <span aria-live="polite">{filtered.length} 条资讯 · {filtered.filter((item) => !isRead(item.key)).length} 条未读</span>
        <div>
          <button type="button" className="text-control" disabled={!filtered.some((item) => !isRead(item.key))} onClick={() => {
            const keys = filtered.filter((item) => !isRead(item.key)).map((item) => item.key);
            setUndoKeys(keys); setReadMany(keys, true);
          }}>全部标为已读</button>
          <button type="button" className="text-control" disabled={!filtered.length} onClick={exportMarkdown}>导出 Markdown</button>
          <a className="text-control" href={`/subscribe?${subscriptionParams}`}>订阅此筛选</a>
        </div>
      </div> : null}
      {undoKeys.length ? <div className="feed-undo" role="status">已将 {undoKeys.length} 条标为已读。<button type="button" className="text-control" onClick={() => { setReadMany(undoKeys, false); setUndoKeys([]); }}>撤销</button></div> : null}

      <div className="feed" data-density={preferences.density}>
        {filtered.map((item, index) => {
          const key = keyOf(item);
          const bookmarked = isBookmarked(key);
          const read = isRead(key);
          return (
            <article key={key} id={item.id} className="feed-item group" data-read={read}>
              <div className="feed-index">{String(index + 1).padStart(2, "0")}</div>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <CategoryTag category={item.category} />
                  <span className="flex items-center gap-1.5 text-[10px] text-[var(--dim)]">
                    <SourceMark source={item.source} sourceName={item.sourceName} />
                    <span className="mono">{item.sourceName}</span>
                    {item.publishedAt ? <span className="mono">· {formatTime(item.publishedAt)}</span> : null}
                    {item.alsoReportedBy?.length ? <span className="mono">· 另 {item.alsoReportedBy.length} 家报道</span> : null}
                  </span>
                  {item.importance >= 90 ? <span className="ref-badge">HOT</span> : null}
                  {item.unverified ? <span className="pending-badge">待核实</span> : null}
                  {read ? <span className="read-badge">已读</span> : null}
                  <button
                    type="button"
                    className="inline-bookmark"
                    aria-label={bookmarked ? `取消收藏：${item.title}` : `收藏：${item.title}`}
                    aria-pressed={bookmarked}
                    onClick={() => toggleBookmark(key)}
                  >
                    {bookmarked ? "已收藏" : "收藏"}
                  </button>
                  <button type="button" className="text-control read-control" onClick={() => setReadMany([key], !read)} aria-label={`${read ? "标为未读" : "标为已读"}：${item.title}`}>{read ? "标为未读" : "标为已读"}</button>
                </div>

                <a href={item.url} target="_blank" rel="noopener noreferrer" className="block" onClick={() => markRead(key)}>
                  <h3 className="feed-title">{item.title}</h3>
                  <p className="feed-summary">{item.summary}</p>
                  {item.correction ? (
                    <span className="mt-3 block rounded-lg border border-[rgba(255,184,77,0.3)] bg-[rgba(255,184,77,0.06)] px-3 py-2 text-[11px] leading-5 text-[#ffcf85]">
                      <strong className="font-semibold">更正 · {item.correction.correctedAt.slice(0, 10)}</strong>
                      <span className="mt-0.5 block">{item.correction.note}</span>
                    </span>
                  ) : null}
                  {item.editorNote ? <p className="editor-note">“{item.editorNote}”</p> : null}
                  {item.tags.length ? (
                    <div className="feed-tags mt-3 flex flex-wrap gap-1.5">
                      {item.tags.slice(0, 4).map((tag) => <span key={tag} className="tag">{tag}</span>)}
                    </div>
                  ) : null}
                </a>
              </div>

              <div className="feed-score">
                <span className="score-num">{item.importance}</span>
                <div className="score-track"><div className="score-fill" style={{ width: `${Math.max(6, item.importance)}%` }} /></div>
                <span className="mono mt-1.5 block text-[8.5px] tracking-[0.1em] text-[var(--dim)]">IMPACT</span>
              </div>
            </article>
          );
        })}
      </div>

      {!filtered.length ? (
        <div className="feed-empty"><p>{reading === "unread" ? "当前筛选下的资讯都已读完。" : "没有匹配的资讯，试试调整关键词或来源。"}</p><button type="button" className="text-control" onClick={resetFilters}>重置所有筛选</button></div>
      ) : (
        <p className="mono mt-3 text-[9px] text-[var(--dim)]">显示 {filtered.length} / {items.length} 条</p>
      )}
    </div>
  );
}
