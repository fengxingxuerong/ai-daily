import type { Metadata } from "next";
import Link from "next/link";
import { getLeaderboard, getModels, getWatchlist } from "@/lib/data";
import { BENCHMARK_KEYS, BENCHMARK_LABELS, DIMENSIONS } from "@/lib/scoring";
import { PageHeader, SectionTitle } from "@/components/Layout";
import { LeaderboardTabs } from "@/components/LeaderboardTabs";

const DESCRIPTION = "按 FrontierCode-AA 2.0、HLE-Diamond 与 AutomationBench-AA 独立评测排序的当前旗舰模型榜单。";

export const metadata: Metadata = {
  title: "权威基准榜单",
  description: DESCRIPTION,
  alternates: { canonical: "/leaderboard" },
  openGraph: { url: "/leaderboard", title: "权威基准榜单", description: DESCRIPTION },
};

export default function LeaderboardPage() {
  const leaderboard = getLeaderboard();
  const models = getModels();
  const watchlist = getWatchlist();
  const complete = models.filter((model) => model.overall !== null);
  const updatedAt = leaderboard.modelsUpdatedAt || leaderboard.generatedAt.slice(0, 10);

  return (
    <div>
      <PageHeader
        kicker="BENCHMARK LEADERBOARD · 公开可追溯"
        title={<>每一项排名，<br className="hidden sm:block" />都有原始出处。</>}
        description="只收录三项成绩齐全的当前旗舰，统一采用 Artificial Analysis 独立评测。不同版本、effort 与套件不混排；缺少同套件成绩的型号不参与排名。"
      >
        <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-[var(--line)] pt-5">
          <span className="mono text-[10.5px] text-[var(--dim)]">{models.length} 款全项旗舰</span>
          <span className="mono text-[10.5px] text-[var(--dim)]">{complete.length} 个进入综合榜</span>
          <span className="mono text-[10.5px] text-[var(--dim)]">数据截至 {updatedAt}</span>
          <span className="mono text-[10.5px] text-[var(--dim)]">独立评测 · 无 LLM 调分</span>
        </div>
      </PageHeader>

      <section className="shell">
        <LeaderboardTabs
          boards={leaderboard.boards}
          dimensions={leaderboard.dimensions}
          insight={leaderboard.insight}
          weights={leaderboard.weights}
          updatedAt={updatedAt}
        />
      </section>

      <section className="shell mt-16">
        <SectionTitle index="02" title="数据完整度" desc="覆盖度不是能力分，只表示这个模型有多少项同口径权威数据。" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {models.map((model) => (
            <div key={model.id} className="card p-5">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-[13.5px] font-medium">{model.name}</p>
                  <p className="mt-1 text-[10px] text-[var(--dim)]">{model.vendor}</p>
                </div>
                <span className="mono text-[18px] text-[var(--acid)]">{Math.round(model.coverage * 100)}%</span>
              </div>
              <div className="mt-4 flex gap-2">
                {BENCHMARK_KEYS.map((key) => (
                  <span key={key} className="chip" data-active={Boolean(model.benchmarks[key])}>
                    {BENCHMARK_LABELS[key]} {model.benchmarks[key] ? model.benchmarks[key]!.score : "暂无"}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
        {watchlist.length ? (
          <p className="mt-4 text-[11px] leading-6 text-[var(--dim)]">
            待评测：{watchlist.map((model) => model.name).join("、")}。这些型号已发布，但缺少同套件独立评测，暂不参与排名。
          </p>
        ) : null}
      </section>

      <section className="shell mt-16">
        <SectionTitle index="03" title="怎么读这张榜" />
        <div className="grid gap-3 md:grid-cols-3">
          <div className="card p-5">
            <p className="mono text-[10px] text-[var(--acid)]">01 / 先看单项</p>
            <h3 className="mt-2 text-[15px] font-semibold">综合分不是唯一答案</h3>
            <p className="mt-2 text-[12px] leading-6 text-[var(--muted)]">写代码看 FrontierCode-AA，做科研看 HLE-Diamond，搭工作流 Agent 看 AutomationBench-AA。不同任务应选择不同基准。</p>
          </div>
          <div className="card p-5">
            <p className="mono text-[10px] text-[var(--acid)]">02 / 再看来源</p>
            <h3 className="mt-2 text-[15px] font-semibold">独立评测，口径透明</h3>
            <p className="mt-2 text-[12px] leading-6 text-[var(--muted)]">三项成绩均由 Artificial Analysis 独立评测，避免厂商自报与不同 harness 混排；每项都保留版本、模式与日期。</p>
          </div>
          <div className="card p-5">
            <p className="mono text-[10px] text-[var(--acid)]">03 / 最后复测</p>
            <h3 className="mt-2 text-[15px] font-semibold">用自己的任务集验证</h3>
            <p className="mt-2 text-[12px] leading-6 text-[var(--muted)]">基准只覆盖特定能力切片。正式选型前，用 20–50 条真实请求做盲测，比任何单一榜单更可靠。</p>
          </div>
        </div>
      </section>

      <section className="shell mt-14">
        <div className="card p-6">
          <p className="text-[13px] leading-7 text-[var(--muted)]">
            想查看每个模型的原始分数、评测模式与来源链接，可以打开{" "}
            <Link href="/models" className="text-[var(--acid)] underline decoration-[rgba(217,255,67,0.35)] underline-offset-4">权威基准矩阵</Link>
            ，或直接访问{" "}
            {DIMENSIONS.filter((dimension) => dimension.sourceUrl).map((dimension, index, items) => (
              <span key={dimension.key}>
                <a href={dimension.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-[var(--acid)] underline decoration-[rgba(217,255,67,0.35)] underline-offset-4">{dimension.benchmark}</a>
                {index < items.length - 1 ? "、" : "。"}
              </span>
            ))}
          </p>
        </div>
      </section>
    </div>
  );
}
