"use client";

import { useMemo, useState } from "react";
import type { ReportItem } from "@/lib/types";
import { formatTime } from "@/lib/format";
import { CategoryTag, SourceMark } from "./Badges";

const ALL = "全部";

export function ReportFeed({ items, showFilters = true }: { items: ReportItem[]; showFilters?: boolean }) {
  const [active, setActive] = useState<string>(ALL);

  const categories = useMemo(() => {
    const unique: string[] = [];
    for (const item of items) if (!unique.includes(item.category)) unique.push(item.category);
    return [ALL, ...unique];
  }, [items]);

  const filtered = active === ALL ? items : items.filter((item) => item.category === active);
  const countFor = (category: string) =>
    category === ALL ? items.length : items.filter((item) => item.category === category).length;

  return (
    <div>
      {showFilters ? (
        <div className="no-scrollbar -mx-1 mb-1 flex items-center gap-2 overflow-x-auto px-1 py-3">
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
      ) : null}

      <div className="feed">
        {filtered.map((item, index) => (
          <a
            key={item.id}
            className="feed-item group"
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            <div className="feed-index">{String(index + 1).padStart(2, "0")}</div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <CategoryTag category={item.category} />
                <span className="flex items-center gap-1.5 text-[10px] text-[var(--dim)]">
                  <SourceMark source={item.source} sourceName={item.sourceName} />
                  <span className="mono">{item.sourceName}</span>
                  {item.publishedAt ? <span className="mono">· {formatTime(item.publishedAt)}</span> : null}
                  {item.alsoReportedBy?.length ? (
                    <span className="mono">· 另 {item.alsoReportedBy.length} 家报道</span>
                  ) : null}
                </span>
                {item.importance >= 90 ? <span className="ref-badge">HOT</span> : null}
                {item.unverified ? <span className="pending-badge">待核实</span> : null}
              </div>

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
                  {item.tags.slice(0, 4).map((tag) => (
                    <span key={tag} className="tag">
                      {tag}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="feed-score">
              <span className="score-num">{item.importance}</span>
              <div className="score-track">
                <div className="score-fill" style={{ width: `${Math.max(6, item.importance)}%` }} />
              </div>
              <span className="mono mt-1.5 block text-[8.5px] tracking-[0.1em] text-[var(--dim)]">IMPACT</span>
            </div>
          </a>
        ))}
      </div>

      {!filtered.length ? (
        <p className="py-16 text-center text-sm text-[var(--muted)]">这个分类今天还没有内容。</p>
      ) : null}
    </div>
  );
}
