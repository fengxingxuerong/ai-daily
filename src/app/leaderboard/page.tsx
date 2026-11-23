import type { Metadata } from "next";
import Link from "next/link";
import { getLeaderboard, getModels } from "@/lib/data";
import { PageHeader, SectionTitle } from "@/components/Layout";
import { LeaderboardTabs } from "@/components/LeaderboardTabs";
import { vendorTint } from "@/lib/ui";

const DESCRIPTION = "按综合、前端、后端、代码、推理、长上下文、中文、工具调用与性价比排序的大模型榜单。";

export const metadata: Metadata = {
  title: "智能榜单",
  description: DESCRIPTION,
  alternates: { canonical: "/leaderboard" },
  openGraph: { url: "/leaderboard", title: "智能榜单", description: DESCRIPTION },
};

export default function LeaderboardPage() {
  const leaderboard = getLeaderboard();
  const models = getModels();
  const overall = leaderboard.boards.overall ?? [];
  const leader = overall[0];
  const moved = [...models].filter((model) => Math.abs(model.trend || 0) > 0).sort((a, b) => Math.abs(b.trend) - Math.abs(a.trend));
  const updatedAt = leaderboard.modelsUpdatedAt || leaderboard.generatedAt.slice(0, 10);

  return (
    <div>
      <PageHeader
        kicker="SMART LEADERBOARD · 每周校准"
        title={
          <>
            一张会自己
            <br className="hidden sm:block" />
            校准的模型榜单。
          </>
        }
        description="九个视角看同一批模型：综合、前端、后端、代码、推理、长上下文、中文、工具调用、性价比。分数只是编辑判断，证据和变化幅度都留在明面上。"
      >
        <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-[var(--line)] pt-5">
          <span className="mono text-[10.5px] text-[var(--dim)]">{models.length} 个模型 · 9 个维度</span>
          <span className="mono text-[10.5px] text-[var(--dim)]">综合第一 {leader?.name ?? "—"} {leader?.score ?? ""}</span>
          <span className="mono text-[10.5px] text-[var(--dim)]">最近校准 {updatedAt}</span>
          <span className="mono text-[10.5px] text-[var(--dim)]">单次变动 ≤ ±3</span>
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
        <SectionTitle
          index="02"
          title="本期变动"
          desc="只有出现新证据的模型才会被调整；幅度被限制在每次 ±3 分。"
          right={<span className="mono text-[10px] text-[var(--dim)]">{moved.length} 个模型有变化</span>}
        />
        {moved.length ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {moved.slice(0, 6).map((model) => (
              <div key={model.id} className="card flex items-center justify-between gap-4 p-5">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full" style={{ background: vendorTint(model.vendor) }} />
                    <p className="truncate text-[13.5px] font-medium">{model.name}</p>
                  </div>
                  <p className="mt-1.5 text-[10px] text-[var(--dim)]">{model.vendor} · 校准于 {model.updatedAt}</p>
                </div>
                <div className="text-right">
                  <span className={`mono text-[18px] ${model.trend > 0 ? "trend-up" : "trend-down"}`}>
                    {model.trend > 0 ? "+" : ""}
                    {model.trend.toFixed(1)}
                  </span>
                  <p className="mono text-[9px] text-[var(--dim)]">综合分</p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="card p-6 text-[13px] text-[var(--muted)]">本期没有满足证据要求的调整，榜单保持不变。</div>
        )}
      </section>

      <section className="shell mt-16">
        <SectionTitle index="03" title="怎么读这张榜" />
        <div className="grid gap-3 md:grid-cols-3">
          <div className="card p-5">
            <p className="mono text-[10px] text-[var(--acid)]">01 / 先看单项</p>
            <h3 className="mt-2 text-[15px] font-semibold">综合分不是唯一答案</h3>
            <p className="mt-2 text-[12px] leading-6 text-[var(--muted)]">
              写前端看「前端」和「代码」，做后端看「后端」与「长上下文」，做 Agent 看「工具调用」。综合分只适合快速缩小范围。
            </p>
          </div>
          <div className="card p-5">
            <p className="mono text-[10px] text-[var(--acid)]">02 / 再看成本</p>
            <h3 className="mt-2 text-[15px] font-semibold">性价比是独立维度</h3>
            <p className="mt-2 text-[12px] leading-6 text-[var(--muted)]">
              价格按官方输入/输出每百万 token 计。高性价比不等于适合所有任务，它只说明单位成本下的能力密度。
            </p>
          </div>
          <div className="card p-5">
            <p className="mono text-[10px] text-[var(--acid)]">03 / 最后复测</p>
            <h3 className="mt-2 text-[15px] font-semibold">用自己的任务集验证</h3>
            <p className="mt-2 text-[12px] leading-6 text-[var(--muted)]">
              榜单会滞后于真实发布，也可能受噪音影响。正式选型前，用 20-50 条自己的真实请求做一轮盲测，比任何榜单都可靠。
            </p>
          </div>
        </div>
      </section>

      <section className="shell mt-14">
        <div className="card p-6">
          <p className="text-[13px] leading-7 text-[var(--muted)]">
            想深入了解分数如何维护、证据如何校验？可以看{" "}
            <Link href="/about" className="text-[var(--acid)] underline decoration-[rgba(217,255,67,0.35)] underline-offset-4">
              自动化说明
            </Link>
            ，或直接打开{" "}
            <Link href="/models" className="text-[var(--acid)] underline decoration-[rgba(217,255,67,0.35)] underline-offset-4">
              能力矩阵
            </Link>
            对比雷达图与价格。
          </p>
        </div>
      </section>
    </div>
  );
}
