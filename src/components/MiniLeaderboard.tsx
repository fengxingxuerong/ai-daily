import Link from "next/link";
import { BENCHMARK_KEYS } from "@/lib/scoring";
import type { ModelEntry } from "@/lib/types";
import { vendorTint } from "@/lib/ui";

export function MiniLeaderboard({ models, limit = 3 }: { models: ModelEntry[]; limit?: number }) {
  const complete = models.filter((model) => model.overall !== null);
  const top = complete.slice(0, limit);
  return (
    <div className="side-card">
      <div className="flex items-center justify-between">
        <p className="side-title">旗舰基准覆盖</p>
        <span className="mono text-[9px] text-[var(--dim)]">官方发布</span>
      </div>

      <div className="mt-4 grid grid-cols-3 divide-x divide-[var(--line)]">
        <div>
          <p className="mono text-[20px] leading-none tracking-[-0.04em]">{models.length}</p>
          <p className="mt-2 text-[9.5px] text-[var(--dim)]">当前旗舰</p>
        </div>
        <div className="pl-3">
          <p className="mono text-[20px] leading-none tracking-[-0.04em] text-[var(--acid)]">{complete.length}</p>
          <p className="mt-2 text-[9.5px] text-[var(--dim)]">三项齐全</p>
        </div>
        <div className="pl-3">
          <p className="mono text-[20px] leading-none tracking-[-0.04em]">{BENCHMARK_KEYS.length}</p>
          <p className="mt-2 text-[9.5px] text-[var(--dim)]">公开基准</p>
        </div>
      </div>

      <div className="mt-4">
        {top.map((model, index) => (
          <Link key={model.id} href="/leaderboard" className="mini-row block">
            <span className="mini-rank">{String(index + 1).padStart(2, "0")}</span>
            <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: vendorTint(model.vendor) }} />
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline justify-between gap-2">
                <span className="truncate text-[12.5px] font-medium text-[var(--text)]">{model.name}</span>
                <span className="mono text-[12px] text-[var(--text)]">{model.overall}</span>
              </span>
              <span className="mt-2 block h-[3px] overflow-hidden rounded-sm bg-[var(--line)]">
                <span className="mini-bar block h-full" style={{ width: `${model.overall ?? 0}%` }} />
              </span>
            </span>
          </Link>
        ))}
        {!top.length ? <p className="text-[11px] leading-5 text-[var(--muted)]">暂时没有三项基准齐全的模型，不生成综合排名。</p> : null}
      </div>

      <Link
        href="/models"
        className="mono mt-4 flex items-center justify-between border-t border-[var(--line)] pt-3 text-[10px] tracking-[0.1em] text-[var(--muted)] transition-colors hover:text-[var(--acid)]"
      >
        <span>查看单项成绩与缺口</span>
        <span>→</span>
      </Link>
    </div>
  );
}

export function SourceBreakdown({ sourceCounts }: { sourceCounts: Record<string, number> }) {
  const entries = Object.entries(sourceCounts).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...entries.map(([, count]) => count));
  return (
    <div className="side-card">
      <div className="flex items-center justify-between">
        <p className="side-title">本期来源</p>
        <span className="mono text-[9px] text-[var(--dim)]">{entries.length} 个</span>
      </div>
      <Link href="/status" className="mono mt-4 flex items-center justify-between border-t border-[var(--line)] pt-3 text-[10px] tracking-[0.1em] text-[var(--muted)] transition-colors hover:text-[var(--acid)]">
        <span>查看全部渠道健康</span>
        <span>→</span>
      </Link>
      <div className="mt-3 space-y-2.5">
        {entries.map(([name, count]) => (
          <div key={name} className="flex items-center gap-3">
            <span className="w-[92px] shrink-0 truncate text-[11px] text-[var(--muted)]">{name}</span>
            <span className="h-[3px] flex-1 overflow-hidden rounded-sm bg-[var(--line)]">
              <span className="block h-full bg-[var(--violet)]" style={{ width: `${(count / max) * 100}%`, opacity: 0.8 }} />
            </span>
            <span className="mono w-4 text-right text-[10px] text-[var(--dim)]">{count}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
