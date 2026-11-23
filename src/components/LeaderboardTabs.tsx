"use client";

import { useState } from "react";
import type { Dimension, DimensionKey, LeaderboardRow, ScoreKey } from "@/lib/types";
import { SCORE_LABELS } from "@/lib/scoring";
import { vendorTint } from "@/lib/ui";

function Trend({ value, size = "sm" }: { value: number; size?: "sm" | "lg" }) {
  if (!value) return <span className="mono text-[10px] text-[var(--dim)]">—</span>;
  const up = value > 0;
  return (
    <span className={`mono ${up ? "trend-up" : "trend-down"} ${size === "lg" ? "text-[12px]" : "text-[10px]"}`}>
      {up ? "▲" : "▼"} {Math.abs(value).toFixed(1)}
    </span>
  );
}

export function LeaderboardTabs({
  boards,
  dimensions,
  insight,
  weights,
  updatedAt,
}: {
  boards: Record<DimensionKey, LeaderboardRow[]>;
  dimensions: Dimension[];
  insight: string;
  weights: Record<ScoreKey, number>;
  updatedAt: string;
}) {
  const [active, setActive] = useState<DimensionKey>("overall");
  const board = boards[active] ?? boards.overall ?? [];
  const top = board.slice(0, 3);
  const rest = board.slice(3);
  const dimension = dimensions.find((item) => item.key === active);
  const isOverall = active === "overall";

  return (
    <div>
      <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-2">
        {dimensions.map((item) => (
          <button
            key={item.key}
            type="button"
            className="chip"
            data-active={active === item.key}
            onClick={() => setActive(item.key)}
            aria-pressed={active === item.key}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <p className="text-[12.5px] text-[var(--muted)]">{dimension?.desc}</p>
        <p className="mono text-[10px] text-[var(--dim)]">更新于 {updatedAt || "—"}</p>
      </div>

      <div className="podium mt-6">
        {top.map((row, index) => (
          <div key={row.id} className="podium-card rise" data-first={index === 0}>
            <div className="flex items-center justify-between">
              <span className="podium-rank">NO.{String(row.rank).padStart(2, "0")}</span>
              {row.openSource ? <span className="ref-badge">OSS</span> : null}
            </div>
            <h3 className="mt-4 text-[20px] font-semibold tracking-[-0.02em]">{row.name}</h3>
            <p className="mt-1 text-[11px] text-[var(--dim)]">{row.vendor}</p>
            <div className="mt-auto flex items-end justify-between pt-5">
              <span className="podium-score" style={{ color: index === 0 ? "var(--acid)" : "var(--text)" }}>
                {row.score}
              </span>
              {isOverall ? <Trend value={row.trend} size="lg" /> : null}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-8">
        {rest.map((row) => (
          <div key={row.id} className="rank-row">
            <span className="rank-num">{String(row.rank).padStart(2, "0")}</span>
            <div className="min-w-0">
              <div className="flex items-baseline gap-2">
                <span className="h-1.5 w-1.5 shrink-0 self-center rounded-full" style={{ background: vendorTint(row.vendor) }} />
                <span className="truncate text-[14px] font-medium">{row.name}</span>
                <span className="text-[10px] text-[var(--dim)]">{row.vendor}</span>
                {row.openSource ? <span className="ref-badge">OSS</span> : null}
              </div>
              <div className="rank-bar mt-2.5 max-w-[560px]">
                <span style={{ width: `${row.score}%` }} />
              </div>
            </div>
            <div className="text-right">
              <div className="mono text-[16px]">{row.score}</div>
              {isOverall ? <Trend value={row.trend} /> : <span className="mono text-[9px] text-[var(--dim)]">/100</span>}
            </div>
          </div>
        ))}
      </div>

      <div className="card mt-8 border-l-2 border-l-[var(--acid)] p-5">
        <p className="kicker">编辑观察</p>
        <p className="mt-2 text-[13.5px] leading-7 text-[var(--muted)]">
          {insight || "本周还没有新的榜单观察，编辑模型会在下次校准后补充。"}
        </p>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="side-card">
          <p className="side-title">综合分权重</p>
          <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3">
            {(Object.keys(weights) as ScoreKey[]).map((key) => (
              <div key={key} className="flex items-center justify-between gap-2 text-[12px]">
                <span className="text-[var(--muted)]">{SCORE_LABELS[key]}</span>
                <span className="mono text-[var(--text)]">{Math.round(weights[key] * 100)}%</span>
              </div>
            ))}
          </div>
        </div>

        <div className="side-card">
          <p className="side-title">评分规则</p>
          <div className="prose-cn mt-3">
            <p className="!mb-2 !text-[12.5px] !leading-6">
              分数 0-100，由编辑模型每周依据新资讯微调；单次单维度最多 ±3 分，且必须附上可核验的原文链接。
            </p>
            <p className="!mb-0 !text-[12.5px] !leading-6">
              初始基线来自公开榜单与社区反馈，不是官方 benchmark。选择模型时请结合自己的任务、预算与合规要求。
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
