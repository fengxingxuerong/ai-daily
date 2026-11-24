import type { Metadata } from "next";
import Link from "next/link";
import { getLeaderboard, getModels } from "@/lib/data";
import { BENCHMARK_KEYS, BENCHMARK_LABELS, DIMENSIONS } from "@/lib/scoring";
import { PageHeader, SectionTitle } from "@/components/Layout";
import { LeaderboardTabs } from "@/components/LeaderboardTabs";

const DESCRIPTION = "按 SWE-bench Verified、GPQA Diamond 与 BFCL V4 公开结果排序的模型基准榜单。";

export const metadata: Metadata = {
  title: "权威基准榜单",
  description: DESCRIPTION,
  alternates: { canonical: "/leaderboard" },
  openGraph: { url: "/leaderboard", title: "权威基准榜单", description: DESCRIPTION },
};

export default function LeaderboardPage() {
  const leaderboard = getLeaderboard();
  const models = getModels();
  const complete = models.filter((model) => model.overall !== null);
  const updatedAt = leaderboard.modelsUpdatedAt || leaderboard.generatedAt.slice(0, 10);

  return (
    <div>
      <PageHeader
        kicker="BENCHMARK LEADERBOARD · 公开可追溯"
        title={<>每一项排名，<br className="hidden sm:block" />都有原始出处。</>}
        description="代码与工具调用来自官方 leaderboard，推理来自厂商官方 GPQA 页面。缺失基准不补分，综合榜只收录三项基准完整覆盖的模型。"
      >
        <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-[var(--line)] pt-5">
          <span className="mono text-[10.5px] text-[var(--dim)]">{models.length} 个模型</span>
          <span className="mono text-[10.5px] text-[var(--dim)]">{complete.length} 个进入综合榜</span>
          <span className="mono text-[10.5px] text-[var(--dim)]">数据截至 {updatedAt}</span>
          <span className="mono text-[10.5px] text-[var(--dim)]">无 LLM 调分</span>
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
      </section>

      <section className="shell mt-16">
        <SectionTitle index="03" title="怎么读这张榜" />
        <div className="grid gap-3 md:grid-cols-3">
          <div className="card p-5">
            <p className="mono text-[10px] text-[var(--acid)]">01 / 先看单项</p>
            <h3 className="mt-2 text-[15px] font-semibold">综合分不是唯一答案</h3>
            <p className="mt-2 text-[12px] leading-6 text-[var(--muted)]">写代码看 SWE-bench，做科研看 GPQA，搭 Agent 看 BFCL。不同任务应选择不同基准。</p>
          </div>
          <div className="card p-5">
            <p className="mono text-[10px] text-[var(--acid)]">02 / 再看来源</p>
            <h3 className="mt-2 text-[15px] font-semibold">官方榜与厂商自报分开标</h3>
            <p className="mt-2 text-[12px] leading-6 text-[var(--muted)]">GPQA 目前主要来自厂商官方页面，可能与第三方复测存在差异；代码和工具调用保留官方评测模式。</p>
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
