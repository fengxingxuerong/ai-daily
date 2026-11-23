"use client";

import { useMemo, useState } from "react";
import type { ModelEntry, ScoreKey } from "@/lib/types";
import { SCORE_KEYS, SCORE_LABELS } from "@/lib/scoring";
import { formatContext, formatPrice } from "@/lib/format";
import { vendorTint } from "@/lib/ui";

type SortKey = "name" | "overall" | ScoreKey | "input" | "output" | "context";

const COLUMNS: { key: SortKey; label: string }[] = [
  { key: "overall", label: "综合" },
  ...SCORE_KEYS.map((key) => ({ key, label: SCORE_LABELS[key] })),
  { key: "input", label: "输入 $/M" },
  { key: "output", label: "输出 $/M" },
  { key: "context", label: "上下文" },
];

function valueOf(model: ModelEntry, key: SortKey): number | string {
  switch (key) {
    case "name":
      return model.name;
    case "overall":
      return model.overall;
    case "input":
      return model.price.input;
    case "output":
      return model.price.output;
    case "context":
      return model.contextWindow;
    default:
      return model.scores[key];
  }
}

function SortButton({
  label,
  sortKey,
  active,
  direction,
  onToggle,
}: {
  label: string;
  sortKey: SortKey;
  active: boolean;
  direction: "asc" | "desc";
  onToggle: (key: SortKey) => void;
}) {
  return (
    <button type="button" onClick={() => onToggle(sortKey)}>
      {label}
      {active ? ` ${direction === "asc" ? "↑" : "↓"}` : ""}
    </button>
  );
}

/** aria-sort 属于列头（columnheader），不能挂在 button 上。 */
function ariaSort(active: boolean, direction: "asc" | "desc"): "ascending" | "descending" | "none" {
  if (!active) return "none";
  return direction === "asc" ? "ascending" : "descending";
}

export function ModelTable({ models }: { models: ModelEntry[] }) {
  const [sort, setSort] = useState<SortKey>("overall");
  const [direction, setDirection] = useState<"asc" | "desc">("desc");

  const maxByKey = useMemo(() => {
    const map: Record<string, number> = { overall: Math.max(...models.map((model) => model.overall)) };
    for (const key of SCORE_KEYS) map[key] = Math.max(...models.map((model) => model.scores[key]));
    return map;
  }, [models]);

  const sorted = useMemo(() => {
    return [...models].sort((a, b) => {
      const av = valueOf(a, sort);
      const bv = valueOf(b, sort);
      const result = typeof av === "string" && typeof bv === "string" ? av.localeCompare(bv) : Number(av) - Number(bv);
      return direction === "asc" ? result : -result;
    });
  }, [models, sort, direction]);

  const toggle = (key: SortKey) => {
    if (sort === key) {
      setDirection((current) => (current === "asc" ? "desc" : "asc"));
    } else {
      setSort(key);
      setDirection(key === "name" ? "asc" : "desc");
    }
  };

  return (
    <div>
      <p className="mono mb-2 text-[9.5px] tracking-[0.12em] text-[var(--dim)] md:hidden">
        ← 左右滑动查看全部 {COLUMNS.length + 1} 列 →
      </p>
      <div className="table-wrap">
        <table className="model-table">
          <thead>
            <tr>
              <th aria-sort={ariaSort(sort === "name", direction)}>
                <SortButton label="模型" sortKey="name" active={sort === "name"} direction={direction} onToggle={toggle} />
              </th>
              {COLUMNS.map((column) => (
                <th key={column.key} aria-sort={ariaSort(sort === column.key, direction)}>
                  <SortButton
                    label={column.label}
                    sortKey={column.key}
                    active={sort === column.key}
                    direction={direction}
                    onToggle={toggle}
                  />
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
                  <div className="mt-0.5 text-[10px] text-[var(--dim)]">
                    {model.vendor} · {model.releaseDate}
                  </div>
                </td>

                <td>
                  <span
                    className="score-cell inline-block min-w-[42px] rounded px-2 py-1"
                    style={{
                      color: model.overall === maxByKey.overall ? "var(--acid)" : "var(--text)",
                      background: `rgba(217,255,67,${model.overall === maxByKey.overall ? 0.14 : 0.035})`,
                    }}
                  >
                    {model.overall}
                  </span>
                </td>

                {SCORE_KEYS.map((key) => {
                  const value = model.scores[key];
                  const isTop = value === maxByKey[key];
                  return (
                    <td key={key}>
                      <span
                        className="score-cell inline-block min-w-[34px] rounded px-1.5 py-1"
                        style={{
                          color: isTop ? "var(--acid)" : "var(--muted)",
                          background: isTop ? "rgba(217,255,67,0.12)" : "transparent",
                        }}
                      >
                        {value}
                      </span>
                    </td>
                  );
                })}

                <td className="mono text-[11px] text-[var(--muted)]">{formatPrice(model.price.input)}</td>
                <td className="mono text-[11px] text-[var(--muted)]">{formatPrice(model.price.output)}</td>
                <td className="mono text-[11px] text-[var(--muted)]">{formatContext(model.contextWindow)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
