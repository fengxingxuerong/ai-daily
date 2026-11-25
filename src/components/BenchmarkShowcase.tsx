"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { BENCHMARK_KEYS, BENCHMARK_LABELS } from "@/lib/scoring";
import type { BenchmarkKey, ModelEntry } from "@/lib/types";

const BENCHMARK_DETAILS: Record<BenchmarkKey, { title: string; benchmark: string }> = {
  coding: { title: "真实仓库评审", benchmark: "FrontierCode-AA 2.0" },
  reasoning: { title: "高难知识问答", benchmark: "HLE-Diamond" },
  toolUse: { title: "跨应用工作流", benchmark: "AutomationBench-AA" },
};

export function BenchmarkShowcase({ models }: { models: ModelEntry[] }) {
  const [active, setActive] = useState<BenchmarkKey>("coding");
  const ranked = useMemo(
    () =>
      [...models]
        .filter((model) => model.benchmarks[active])
        .sort((a, b) => (b.benchmarks[active]?.score ?? 0) - (a.benchmarks[active]?.score ?? 0))
        .slice(0, 3),
    [active, models],
  );
  const detail = BENCHMARK_DETAILS[active];

  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="mono text-[9.5px] uppercase tracking-[0.16em] text-[var(--dim)]">BENCHMARK SNAPSHOT</p>
          <p className="mt-1.5 text-[13px] font-medium">{detail.title}</p>
        </div>
        <span className="mono text-[9px] text-[var(--dim)]">{detail.benchmark}</span>
      </div>

      <div className="no-scrollbar -mx-1 mt-4 flex gap-2 overflow-x-auto px-1 pb-1" role="group" aria-label="切换基准维度">
        {BENCHMARK_KEYS.map((key) => (
          <button
            key={key}
            type="button"
            className="chip"
            data-active={active === key}
            aria-pressed={active === key}
            onClick={() => setActive(key)}
          >
            {BENCHMARK_LABELS[key]}
          </button>
        ))}
      </div>

      <div className="mt-4 min-h-[150px]" aria-live="polite" aria-atomic="true">
        {ranked.map((model, index) => {
          const metric = model.benchmarks[active]!;
          return (
            <div key={model.id} className="grid grid-cols-[20px_minmax(0,1fr)_auto] items-center gap-3 border-b border-[var(--line)] py-3 last:border-b-0">
              <span className="mono text-[10px] text-[var(--dim)]">{String(index + 1).padStart(2, "0")}</span>
              <div className="min-w-0">
                <p className="truncate text-[12.5px] font-medium text-[var(--text)]">{model.name}</p>
                <p className="mono mt-1 truncate text-[8.5px] tracking-[0.04em] text-[var(--dim)]">{metric.mode} · {metric.observedAt}</p>
              </div>
              <span className="mono text-[19px] leading-none tracking-[-0.04em] text-[var(--acid)]">{metric.score}</span>
            </div>
          );
        })}
        {!ranked.length ? <p className="py-10 text-[12px] text-[var(--muted)]">这个基准暂时没有可展示的官方成绩。</p> : null}
      </div>

      <Link href="/models" className="mono mt-3 inline-flex items-center gap-2 text-[9.5px] tracking-[0.1em] text-[var(--muted)] transition-colors hover:text-[var(--acid)]">
        查看来源与完整矩阵 <span aria-hidden="true">→</span>
      </Link>
    </div>
  );
}
