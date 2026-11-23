import type { ReportItem } from "@/lib/types";
import { CategoryTag, SourceMark } from "./Badges";

export function StoryCard({ item, index }: { item: ReportItem; index: number }) {
  return (
    <a href={item.url} target="_blank" rel="noopener noreferrer" className="story-card group">
      <div className="flex items-start justify-between">
        <span className="story-rank">0{index + 1} / 必读</span>
        <SourceMark source={item.source} sourceName={item.sourceName} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <CategoryTag category={item.category} />
        <span className="mono text-[9.5px] text-[var(--dim)]">{item.sourceName}</span>
      </div>

      <h3 className="story-title group-hover:text-[var(--acid)]">{item.title}</h3>
      <p className="story-summary">{item.summary}</p>

      <div className="mt-auto flex items-end justify-between pt-2">
        <span className="mono text-[10px] text-[var(--dim)]">IMPACT {item.importance}</span>
        <span className="mono text-[10px] text-[var(--dim)] transition-colors group-hover:text-[var(--acid)]">
          阅读原文 ↗
        </span>
      </div>
    </a>
  );
}
