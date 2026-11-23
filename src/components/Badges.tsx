import type { Category, SourceKey } from "@/lib/types";
import { categoryClass, sourceMeta } from "@/lib/ui";

export function SourceMark({ source, sourceName }: { source: SourceKey; sourceName?: string }) {
  const meta = sourceMeta[source] ?? sourceMeta.rss;
  return (
    <span
      className="src-mark"
      style={{ color: meta.color, borderColor: `${meta.color}44` }}
      title={sourceName ?? meta.label}
      aria-label={sourceName ?? meta.label}
    >
      {meta.mark}
    </span>
  );
}

export function CategoryTag({ category }: { category: Category }) {
  return <span className={`cat ${categoryClass[category] ?? "cat-industry"}`}>{category}</span>;
}
