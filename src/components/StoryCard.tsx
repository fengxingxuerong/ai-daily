"use client";

import type { ReportItem } from "@/lib/types";
import { CategoryTag, SourceMark } from "./Badges";
import { useLibrary } from "./NewsLibrary";

export function StoryCard({ item, index, date, variant = "default" }: { item: ReportItem & { date?: string }; index: number; date?: string; variant?: "default" | "lead" | "brief" }) {
  const { markRead } = useLibrary();
  return (
    <a href={item.url} target="_blank" rel="noopener noreferrer" className={`story-card group story-${variant}`} onClick={() => { if (date || item.date) markRead(`${date || item.date}:${item.id}`); }}>
      <div className="flex items-start justify-between">
        <span className="story-rank">0{index + 1} / 必读</span>
        <SourceMark source={item.source} sourceName={item.sourceName} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <CategoryTag category={item.category} />
        <span className="mono text-[9.5px] text-[var(--dim)]">{item.sourceName}</span>
        {item.unverified ? (
          <span className="mono rounded-full border border-[rgba(255,184,77,0.35)] px-2 py-0.5 text-[9px] text-[#ffb84d]">待核实</span>
        ) : item.alsoReportedBy?.length ? (
          <span className="mono rounded-full border border-[var(--line-2)] px-2 py-0.5 text-[9px] text-[var(--muted)]">另有 {item.alsoReportedBy.length} 家报道</span>
        ) : null}
      </div>

      <h3 className="story-title group-hover:text-[var(--acid)]">{item.title}</h3>
      <p className="story-summary">{item.summary}</p>
      {item.correction ? (
        <span className="mt-3 block rounded-lg border border-[rgba(255,184,77,0.3)] bg-[rgba(255,184,77,0.06)] px-3 py-2 text-[11px] leading-5 text-[#ffcf85]">
          <strong className="font-semibold">更正 · {item.correction.correctedAt.slice(0, 10)}</strong>
          <span className="mt-0.5 block">{item.correction.note}</span>
        </span>
      ) : null}

      <div className="mt-auto flex items-end justify-between pt-2">
        <span className="mono text-[10px] text-[var(--dim)]">IMPACT {item.importance}</span>
        <span className="mono text-[10px] text-[var(--dim)] transition-colors group-hover:text-[var(--acid)]">
          阅读原文 ↗
        </span>
      </div>
    </a>
  );
}
