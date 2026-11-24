"use client";

import { useMemo, useState } from "react";
import type { BenchmarkKey, ModelEntry } from "@/lib/types";
import { BENCHMARK_LABELS } from "@/lib/scoring";
import { formatContext, formatPrice } from "@/lib/format";
import { vendorTint } from "@/lib/ui";

type SortKey = "name" | "overall" | BenchmarkKey | "input" | "output" | "context";

const COLUMNS: { key: SortKey; label: string }[] = [
  { key: "overall", label: "综合" },
  ...(["coding", "reasoning", "toolUse"] as BenchmarkKey[]).map((key) => ({ key, label: BENCHMARK_LABELS[key] })),
  { key: "input", label: "输入 $/M" },
  { key: "output", label: "输出 $/M" },
  { key: "context", label: "上下文" },
];

function valueOf(model: ModelEntry, key: SortKey): number | string | null {
  switch (key) {
    case "name": return model.name;
    case "overall": return model.overall;
    case "input": return model.price?.input ?? null;
    case "output": return model.price?.output ?? null;
    case "context": return model.contextWindow;
    default: return model.benchmarks[key]?.score ?? null;
  }
}

function SortButton({ label, sortKey, active, direction, onToggle }: { label: string; sortKey: SortKey; active: boolean; direction: "asc" | "desc"; onToggle: (key: SortKey) => void }) {
  return <button type="button" onClick={() => onToggle(sortKey)}>{label}{active ? ` ${direction === "asc" ? "↑" : "↓"}` : ""}</button>;
}

function ariaSort(active: boolean, direction: "asc" | "desc"): "ascending" | "descending" | "none" {
  if (!active) return "none";
  return direction === "asc" ? "ascending" : "descending";
}

export function ModelTable({ models }: { models: ModelEntry[] }) {
  const [sort, setSort] = useState<SortKey>("overall");
  const [direction, setDirection] = useState<"asc" | "desc">("desc");

  const maxByKey = {
    overall: Math.max(0, ...models.map((model) => model.overall ?? 0)),
    coding: Math.max(0, ...models.map((model) => model.benchmarks.coding?.score ?? 0)),
    reasoning: Math.max(0, ...models.map((model) => model.benchmarks.reasoning?.score ?? 0)),
    toolUse: Math.max(0, ...models.map((model) => model.benchmarks.toolUse?.score ?? 0)),
  };

  const sorted = useMemo(() => [...models].sort((a, b) => {
    const av = valueOf(a, sort);
    const bv = valueOf(b, sort);
    if (av === null && bv === null) return a.name.localeCompare(b.name);
    if (av === null) return 1;
    if (bv === null) return -1;
    const result = typeof av === "string" && typeof bv === "string" ? av.localeCompare(bv) : Number(av) - Number(bv);
    return direction === "asc" ? result : -result;
  }), [direction, models, sort]);

  const toggle = (key: SortKey) => {
    if (sort === key) setDirection((current) => current === "asc" ? "desc" : "asc");
    else {
      setSort(key);
      setDirection(key === "name" ? "asc" : "desc");
    }
  };

  return (
    <div>
      <p className="mono mb-2 text-[9.5px] tracking-[0.12em] text-[var(--dim)] md:hidden">← 左右滑动查看全部 {COLUMNS.length + 1} 列 →</p>
      <div className="table-wrap">
        <table className="model-table">
          <thead>
            <tr>
              <th aria-sort={ariaSort(sort === "name", direction)}><SortButton label="模型" sortKey="name" active={sort === "name"} direction={direction} onToggle={toggle} /></th>
              {COLUMNS.map((column) => (
                <th key={column.key} aria-sort={ariaSort(sort === column.key, direction)}>
                  <SortButton label={column.label} sortKey={column.key} active={sort === column.key} direction={direction} onToggle={toggle} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.map((model) => (
              <tr key={model.id}>
                <td>
                  <div className="flex items-center gap-2.5">
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: vendorTint(model.vendor) }} />
                    <span className="font-medium text-[var(--text)]">{model.name}</span>
                    {model.openSource ? <span className="ref-badge">OSS</span> : null}
                  </div>
                  <div className="mt-0.5 text-[10px] text-[var(--dim)]">{model.vendor} · {model.releaseDate} · 覆盖 {Math.round(model.coverage * 100)}%</div>
                </td>
                <td><MetricCell value={model.overall} top={model.overall !== null && model.overall === maxByKey.overall} /></td>
                {(["coding", "reasoning", "toolUse"] as BenchmarkKey[]).map((key) => {
                  const metric = model.benchmarks[key];
                  return (
                    <td key={key}>
                      {metric ? (
                        <a href={metric.sourceUrl} target="_blank" rel="noopener noreferrer" title={`${metric.benchmark} · ${metric.mode} · ${metric.sourceTitle}`}>
                          <MetricCell value={metric.score} top={metric.score === maxByKey[key]} />
                        </a>
                      ) : <span className="mono text-[11px] text-[var(--dim)]">暂无</span>}
                    </td>
                  );
                })}
                <td className="mono text-[11px] text-[var(--muted)]">{model.price ? formatPrice(model.price.input) : "—"}</td>
                <td className="mono text-[11px] text-[var(--muted)]">{model.price ? formatPrice(model.price.output) : "—"}</td>
                <td className="mono text-[11px] text-[var(--muted)]">{model.contextWindow ? formatContext(model.contextWindow) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function MetricCell({ value, top }: { value: number | null; top: boolean }) {
  if (value === null) return <span className="mono text-[11px] text-[var(--dim)]">—</span>;
  return (
    <span className={`score-cell inline-block min-w-[42px] rounded px-2 py-1 ${top ? "text-[var(--acid)]" : "text-[var(--text)]"}`} style={{ background: top ? "rgba(217,255,67,0.14)" : "rgba(217,255,67,0.035)" }}>
      {value}
    </span>
  );
}
