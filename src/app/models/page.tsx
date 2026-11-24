import type { Metadata } from "next";
import Link from "next/link";
import { getConfig, getModels } from "@/lib/data";
import { BENCHMARK_KEYS, BENCHMARK_LABELS, DIMENSIONS } from "@/lib/scoring";
import { formatContext, formatPrice } from "@/lib/format";
import { vendorTint } from "@/lib/ui";
import { PageHeader, SectionTitle } from "@/components/Layout";
import { RadarChart } from "@/components/RadarChart";
import { ModelTable } from "@/components/ModelTable";
import type { BenchmarkKey, ModelEntry } from "@/lib/types";

const DESCRIPTION = "基于 SWE-bench Verified、GPQA Diamond 与 BFCL V4 的可追溯模型基准矩阵。";

export const metadata: Metadata = {
  title: "权威基准矩阵",
  description: DESCRIPTION,
  alternates: { canonical: "/models" },
  openGraph: { url: "/models", title: "权威基准矩阵", description: DESCRIPTION },
};

function bestBy(models: ModelEntry[], key: BenchmarkKey) {
  return [...models].filter((model) => model.benchmarks[key]).sort((a, b) => (b.benchmarks[key]?.score ?? 0) - (a.benchmarks[key]?.score ?? 0))[0];
}

function HighlightCard({ label, model, score, note, accent }: { label: string; model: ModelEntry; score: number; note: string; accent: string }) {
  return (
    <Link href="/leaderboard" className="card lift flex min-h-[150px] flex-col p-5 max-sm:min-h-0 max-sm:p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="mono whitespace-nowrap text-[9.5px] uppercase tracking-[0.14em] text-[var(--dim)]">{label}</span>
        <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: accent }} />
      </div>
      <p className="mt-4 line-clamp-2 text-[17px] font-semibold leading-tight tracking-[-0.02em] max-sm:mt-3 max-sm:text-[14px]">{model.name}</p>
      <p className="mt-1 truncate text-[10px] text-[var(--dim)]">{model.vendor}</p>
      <div className="mt-auto flex items-end justify-between pt-4 max-sm:pt-3">
        <span className="mono text-[27px] leading-none tracking-[-0.04em] max-sm:text-[22px]" style={{ color: accent }}>{score}</span>
        <span className="mono text-[9px] text-[var(--dim)]">/100</span>
      </div>
      <p className="mt-2 line-clamp-2 text-[10.5px] leading-5 text-[var(--muted)] max-sm:hidden">{note}</p>
    </Link>
  );
}

function BenchmarkPanel({ title, desc, models, dimension, accent }: { title: string; desc: string; models: ModelEntry[]; dimension: BenchmarkKey; accent: string }) {
  const ranked = [...models].filter((model) => model.benchmarks[dimension]).sort((a, b) => (b.benchmarks[dimension]?.score ?? 0) - (a.benchmarks[dimension]?.score ?? 0)).slice(0, 5);
  return (
    <div className="card p-6">
      <div className="flex items-baseline justify-between gap-3">
        <div>
          <h3 className="text-[17px] font-semibold tracking-[-0.02em]">{title}</h3>
          <p className="mt-1 text-[11px] leading-5 text-[var(--muted)]">{desc}</p>
        </div>
        <span className="mono text-[9px] tracking-[0.12em] text-[var(--dim)]">TOP {ranked.length}</span>
      </div>
      <div className="mt-5 space-y-4">
        {ranked.map((model, index) => {
          const metric = model.benchmarks[dimension]!;
          return (
            <a key={model.id} href={metric.sourceUrl} target="_blank" rel="noopener noreferrer" className="block rounded-md transition-colors hover:bg-white/[0.025]">
              <div className="flex items-center gap-3">
                <span className="mono w-4 text-[10px] text-[var(--dim)]">{index + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-[12.5px]">{model.name}</span>
                    <span className="mono text-[12px]" style={{ color: index === 0 ? accent : "var(--muted)" }}>{metric.score}</span>
                  </span>
                  <span className="mt-2 block h-[3px] overflow-hidden rounded-sm bg-[var(--line)]">
                    <span className="block h-full rounded-sm" style={{ width: `${metric.score}%`, background: index === 0 ? accent : `${accent}66` }} />
                  </span>
                  <span className="mono mt-1.5 block truncate text-[8.5px] text-[var(--dim)]">{metric.mode} · {metric.observedAt}</span>
                </span>
              </div>
            </a>
          );
        })}
      </div>
    </div>
  );
}

export default function ModelsPage() {
  const models = getModels();
  const config = getConfig();
  const complete = models.filter((model) => model.overall !== null);
  const codingBest = bestBy(models, "coding");
  const reasoningBest = bestBy(models, "reasoning");
  const toolBest = bestBy(models, "toolUse");

  return (
    <div>
      <PageHeader
        kicker="BENCHMARK MATRIX · 权威基准"
        title={<>只跑分，<br className="hidden sm:block" />不猜分。</>}
        description="代码采用 SWE-bench Verified 官方榜，推理采用厂商官方 GPQA Diamond 页面，工具调用采用 BFCL V4 官方结果。缺失数据直接标注，综合分只对三项基准完整覆盖的模型计算。"
      >
        <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-[var(--line)] pt-5">
          <span className="mono text-[10.5px] text-[var(--dim)]">{models.length} 个模型</span>
          <span className="mono text-[10.5px] text-[var(--dim)]">{complete.length} 个完整覆盖</span>
          <span className="mono text-[10.5px] text-[var(--dim)]">3 项公开基准</span>
          <span className="mono text-[10.5px] text-[var(--dim)]">LLM 不参与评分</span>
        </div>
      </PageHeader>

      <section className="shell">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {complete[0] ? <HighlightCard label="综合第一 · 3/3" model={complete[0]} score={complete[0].overall!} note="代码 40% · 推理 30% · 工具调用 30%" accent="#d9ff43" /> : null}
          <HighlightCard label="代码第一" model={codingBest} score={codingBest.benchmarks.coding!.score} note="SWE-bench Verified 官方榜" accent="#d9ff43" />
          <HighlightCard label="推理第一" model={reasoningBest} score={reasoningBest.benchmarks.reasoning!.score} note="GPQA Diamond · 厂商官方成绩" accent="#9b8cff" />
          <HighlightCard label="工具调用第一" model={toolBest} score={toolBest.benchmarks.toolUse!.score} note="BFCL V4 官方榜" accent="#59e3c4" />
        </div>
      </section>

      <section className="shell mt-16">
        <SectionTitle index="01" title="三项基准分别谁更强" desc="每项分数保留原始评测模式与日期，点击可查来源。" />
        <div className="grid gap-4 md:grid-cols-3">
          <BenchmarkPanel title="代码 · 真实仓库修复" desc="SWE-bench Verified，统一 mini-SWE-agent 口径" models={models} dimension="coding" accent="#d9ff43" />
          <BenchmarkPanel title="推理 · 博士级科学问答" desc="GPQA Diamond，厂商官方公布成绩" models={models} dimension="reasoning" accent="#9b8cff" />
          <BenchmarkPanel title="工具调用 · 函数与智能体" desc="BFCL V4 Overall Accuracy" models={models} dimension="toolUse" accent="#59e3c4" />
        </div>
      </section>

      <section className="shell mt-16">
        <SectionTitle index="02" title="完整覆盖模型雷达" desc="只有三项基准齐全的模型才绘制综合雷达，避免把缺失值当成 0。" />
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {complete.map((model) => (
            <div key={model.id} className="card lift p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full" style={{ background: vendorTint(model.vendor) }} />
                    <h3 className="text-[15.5px] font-semibold tracking-[-0.02em]">{model.name}</h3>
                    {model.openSource ? <span className="ref-badge">OSS</span> : null}
                  </div>
                  <p className="mt-1 text-[10px] text-[var(--dim)]">{model.vendor} · 综合 {model.overall}</p>
                </div>
                <span className="mono text-[24px] leading-none tracking-[-0.05em]">{model.overall}</span>
              </div>
              <div className="mx-auto mt-2 max-w-[230px]"><RadarChart metrics={model.benchmarks} id={model.id} /></div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {BENCHMARK_KEYS.map((key) => <span key={key} className="tag">{BENCHMARK_LABELS[key]} {model.benchmarks[key]?.score}</span>)}
              </div>
              <div className="mt-4 border-t border-[var(--line)] pt-3 text-[10px] leading-5 text-[var(--dim)]">
                上下文 {model.contextWindow ? formatContext(model.contextWindow) : "暂无权威数据"} · 输入 {model.price ? formatPrice(model.price.input) : "—"} / 输出 {model.price ? formatPrice(model.price.output) : "—"} 每百万 token
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="shell mt-16">
        <SectionTitle index="03" title="完整对比表" desc="点击表头排序；黄色高亮为该基准当前最高分；“暂无”表示没有纳入同口径权威数据。" />
        <ModelTable models={models} />
      </section>

      <section className="shell mt-16">
        <SectionTitle index="04" title="口径与边界" desc="权威不等于绝对真实；这里公开每一项数据的来源、模式与缺口。" />
        <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="grid gap-3 sm:grid-cols-3">
            {DIMENSIONS.filter((dimension) => dimension.key !== "overall").map((dimension) => (
              <div key={dimension.key} className="card p-4">
                <p className="text-[13px] font-medium">{dimension.label}</p>
                <p className="mono mt-1 text-[9px] text-[var(--acid)]">{dimension.benchmark}</p>
                <p className="mt-2 text-[11px] leading-5 text-[var(--muted)]">{dimension.desc}</p>
                {dimension.sourceUrl ? <a href={dimension.sourceUrl} target="_blank" rel="noopener noreferrer" className="mono mt-3 inline-block text-[9px] text-[var(--acid)]">官方来源 ↗</a> : null}
              </div>
            ))}
          </div>

          <div className="card p-6">
            <p className="kicker">计算规则</p>
            <div className="prose-cn mt-4">
              <p>综合分 = 代码 × {Math.round(config.weights.coding * 100)}% + 推理 × {Math.round(config.weights.reasoning * 100)}% + 工具调用 × {Math.round(config.weights.toolUse * 100)}%。</p>
              <p>任一基准缺失时不计算综合分，不用 0 填充，也不让 LLM 根据新闻加减分。</p>
              <p className="!mb-0">GPQA 为厂商自报成绩，可能与第三方复测存在差异；SWE-bench 与 BFCL 的脚手架、推理档位也不同，跨榜比较需看模式。</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
