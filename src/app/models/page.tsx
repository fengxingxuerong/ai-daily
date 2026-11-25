import type { Metadata } from "next";
import Link from "next/link";
import { getConfig, getModels, getWatchlist } from "@/lib/data";
import { BENCHMARK_KEYS, BENCHMARK_LABELS, DIMENSIONS } from "@/lib/scoring";
import { formatContext, formatPrice } from "@/lib/format";
import { vendorTint } from "@/lib/ui";
import { PageHeader, SectionTitle } from "@/components/Layout";
import { RadarChart } from "@/components/RadarChart";
import { ModelTable } from "@/components/ModelTable";
import type { BenchmarkKey, ModelEntry } from "@/lib/types";

const DESCRIPTION = "基于 FrontierCode-AA 2.0、HLE-Diamond 与 AutomationBench-AA 独立评测的当前旗舰模型矩阵。";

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
  const watchlist = getWatchlist();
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
        description="只收录三项成绩齐全的当前旗舰，统一采用 Artificial Analysis 独立评测：FrontierCode-AA 2.0、HLE-Diamond、AutomationBench-AA。缺少同套件成绩的型号进入待评测区。"
      >
        <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-[var(--line)] pt-5">
          <span className="mono text-[10.5px] text-[var(--dim)]">{models.length} 款全项旗舰</span>
          <span className="mono text-[10.5px] text-[var(--dim)]">{watchlist.length} 款待评测</span>
          <span className="mono text-[10.5px] text-[var(--dim)]">3 项独立评测</span>
          <span className="mono text-[10.5px] text-[var(--dim)]">LLM 不参与评分</span>
        </div>
      </PageHeader>

      <section className="shell">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {complete[0] ? <HighlightCard label="综合第一 · 3/3" model={complete[0]} score={complete[0].overall!} note="代码 40% · 推理 30% · 工具调用 30%" accent="#d9ff43" /> : null}
          <HighlightCard label="代码第一" model={codingBest} score={codingBest.benchmarks.coding!.score} note="FrontierCode-AA 2.0 · 独立评测" accent="#d9ff43" />
          <HighlightCard label="推理第一" model={reasoningBest} score={reasoningBest.benchmarks.reasoning!.score} note="HLE-Diamond · 独立评测" accent="#9b8cff" />
          <HighlightCard label="工具调用第一" model={toolBest} score={toolBest.benchmarks.toolUse!.score} note="AutomationBench-AA · 独立评测" accent="#59e3c4" />
        </div>
      </section>

      <section className="shell mt-16">
        <SectionTitle index="01" title="三项基准分别谁更强" desc="每项分数保留原始评测模式与日期，点击可查来源。" />
        <div className="grid gap-4 md:grid-cols-3">
          <BenchmarkPanel title="代码 · 真实仓库评审" desc="FrontierCode-AA 2.0，统一 Stirrup 框架" models={models} dimension="coding" accent="#d9ff43" />
          <BenchmarkPanel title="推理 · 高难知识问答" desc="HLE-Diamond，1,000 题且不使用工具" models={models} dimension="reasoning" accent="#9b8cff" />
          <BenchmarkPanel title="工具调用 · 跨应用工作流" desc="AutomationBench-AA，私有 657 任务" models={models} dimension="toolUse" accent="#59e3c4" />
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
        <SectionTitle index="03" title="完整对比表" desc="点击表头排序；黄色高亮为该基准当前最高分；“暂无”表示该旗舰尚未公布可对齐的同口径官方成绩。" />
        <ModelTable models={models} />
      </section>

      <section className="shell mt-16">
        <SectionTitle index="04" title="待评测旗舰" desc="已发布但缺少同套件独立评测，暂不参与排名；不用 30B 消融或旧型号成绩代填。" />
        <div className="grid gap-4 md:grid-cols-2">
          {watchlist.map((model) => (
            <div key={model.id} className="card p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-[15px] font-semibold tracking-[-0.02em]">{model.name}</h3>
                  <p className="mt-1 text-[10px] text-[var(--dim)]">{model.vendor} · {model.releaseDate}</p>
                </div>
                <span className="ref-badge">待评测</span>
              </div>
              <p className="mt-3 text-[12px] leading-6 text-[var(--muted)]">{model.reason}</p>
              <a href={model.sourceUrl} target="_blank" rel="noopener noreferrer" className="mono mt-3 inline-block text-[9.5px] text-[var(--acid)]">
                官方发布页 ↗
              </a>
            </div>
          ))}
        </div>
      </section>

      <section className="shell mt-16">
        <SectionTitle index="05" title="口径与边界" desc="权威不等于绝对真实；这里公开每一项数据的来源、模式与缺口。" />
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
              <p className="!mb-0">三项成绩均由 Artificial Analysis 独立评测，避免厂商自报与不同 harness 混排。分数仍受模型版本、effort 与评测时间影响，比较前请看每行的 mode 与 version。</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
