"use client";

import { useMemo, useState } from "react";
import type { ReportItem } from "@/lib/types";
import { formatTime } from "@/lib/format";
import { CategoryTag, SourceMark } from "./Badges";
import { useLibrary } from "./NewsLibrary";

const ALL = "全部";

type FeedItem = ReportItem & { date?: string; key?: string };

export function ReportFeed({ items, showFilters = true, date = "" }: { items: FeedItem[]; showFilters?: boolean; date?: string }) {
  const [active, setActive] = useState<string>(ALL);
  const [query, setQuery] = useState("");
  const [source, setSource] = useState(ALL);
  const [timeRange, setTimeRange] = useState("all");
  const { isBookmarked, isRead, markRead, toggleBookmark } = useLibrary();
  const keyOf = (item: FeedItem) => item.key || `${item.date || date}:${item.id}`;

  const categories = useMemo(() => {
    const unique: string[] = [];
    for (const item of items) if (!unique.includes(item.category)) unique.push(item.category);
    return [ALL, ...unique];
  }, [items]);
  const sources = useMemo(() => [...new Set(items.map((item) => item.sourceName))].sort((a, b) => a.localeCompare(b, "zh-CN")), [items]);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    const now = Date.now();
    const windowHours = timeRange === "24h" ? 24 : timeRange === "72h" ? 72 : timeRange === "7d" ? 168 : null;
    return items.filter((item) => {
      if (active !== ALL && item.category !== active) return false;
      if (source !== ALL && item.sourceName !== source) return false;
      if (windowHours) {
        const published = Date.parse(item.publishedAt || `${item.date || date || "1970-01-01"}T00:00:00+08:00`);
        if (!Number.isFinite(published) || now - published > windowHours * 3_600_000) return false;
      }
      if (!normalized) return true;
      return [item.title, item.summary, item.sourceName, item.category, item.editorNote, ...(item.tags || [])]
        .join(" ")
        .toLowerCase()
        .includes(normalized);
    });
  }, [active, date, items, query, source, timeRange]);

  const countFor = (category: string) =>
    category === ALL ? items.length : items.filter((item) => item.category === category).length;

  return (
    <div>
      {showFilters ? (
        <div className="feed-tools">
          <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_170px_130px]">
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
              <option value="24h">最近 24 小时</option>
              <option value="72h">最近 72 小时</option>
              <option value="7d">最近 7 天</option>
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
        </div>
      ) : null}

      <div className="feed">
        {filtered.map((item, index) => {
          const key = keyOf(item);
          const bookmarked = isBookmarked(key);
          const read = isRead(key);
          return (
            <article key={item.id} className="feed-item group">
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
                    <div className="mt-3 flex flex-wrap gap-1.5">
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
        <p className="py-16 text-center text-sm text-[var(--muted)]">没有匹配的资讯，试试清空搜索或切换筛选条件。</p>
      ) : (
        <p className="mono mt-3 text-[9px] text-[var(--dim)]">显示 {filtered.length} / {items.length} 条</p>
      )}
    </div>
  );
}
