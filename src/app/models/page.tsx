import type { Metadata } from "next";
import Link from "next/link";
import { getConfig, getModels } from "@/lib/data";
import { DIMENSIONS, SCORE_KEYS, SCORE_LABELS } from "@/lib/scoring";
import { formatContext, formatPrice } from "@/lib/format";
import { vendorTint } from "@/lib/ui";
import { PageHeader, SectionTitle } from "@/components/Layout";
import { RadarChart } from "@/components/RadarChart";
import { ModelTable } from "@/components/ModelTable";
import type { ModelEntry, ScoreKey } from "@/lib/types";

const DESCRIPTION = "大模型在前端、后端、代码、推理、长上下文、中文、工具调用与性价比八个维度上的对比。";

export const metadata: Metadata = {
  title: "模型能力矩阵",
  description: DESCRIPTION,
  alternates: { canonical: "/models" },
  openGraph: { url: "/models", title: "模型能力矩阵", description: DESCRIPTION },
};

function bestBy(models: ModelEntry[], key: ScoreKey) {
  return [...models].sort((a, b) => b.scores[key] - a.scores[key])[0];
}

function HighlightCard({
  label,
  model,
  score,
  note,
  accent,
}: {
  label: string;
  model: ModelEntry;
  score: number;
  note: string;
  accent: string;
}) {
  return (
    <Link href="/leaderboard" className="card lift flex min-h-[150px] flex-col p-5 max-sm:min-h-0 max-sm:p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="mono whitespace-nowrap text-[9.5px] uppercase tracking-[0.14em] text-[var(--dim)]">{label}</span>
        <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: accent }} />
      </div>
      <p className="mt-4 line-clamp-2 text-[17px] font-semibold leading-tight tracking-[-0.02em] max-sm:mt-3 max-sm:text-[14px]">
        {model.name}
      </p>
      <p className="mt-1 truncate text-[10px] text-[var(--dim)]">{model.vendor}</p>
      <div className="mt-auto flex items-end justify-between pt-4 max-sm:pt-3">
        <span className="mono text-[27px] leading-none tracking-[-0.04em] max-sm:text-[22px]" style={{ color: accent }}>
          {score}
        </span>
        <span className="mono text-[9px] text-[var(--dim)]">/100</span>
      </div>
      <p className="mt-2 line-clamp-2 text-[10.5px] leading-5 text-[var(--muted)] max-sm:hidden">{note}</p>
    </Link>
  );
}

function ComparePanel({
  title,
  desc,
  models,
  dimension,
  accent,
}: {
  title: string;
  desc: string;
  models: ModelEntry[];
  dimension: ScoreKey;
  accent: string;
}) {
  return (
    <div className="card p-6">
      <div className="flex items-baseline justify-between gap-3">
        <div>
          <h3 className="text-[17px] font-semibold tracking-[-0.02em]">{title}</h3>
          <p className="mt-1 text-[11px] leading-5 text-[var(--muted)]">{desc}</p>
        </div>
        <span className="mono text-[9px] tracking-[0.12em] text-[var(--dim)]">TOP 5</span>
      </div>
      <div className="mt-5 space-y-4">
        {models.map((model, index) => (
          <div key={model.id} className="flex items-center gap-3">
            <span className="mono w-4 text-[10px] text-[var(--dim)]">{index + 1}</span>
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline justify-between gap-2">
                <span className="truncate text-[12.5px]">{model.name}</span>
                <span className="mono text-[12px]" style={{ color: index === 0 ? accent : "var(--muted)" }}>
                  {model.scores[dimension]}
                </span>
              </span>
              <span className="mt-2 block h-[3px] overflow-hidden rounded-sm bg-[var(--line)]">
                <span
                  className="block h-full rounded-sm"
                  style={{ width: `${model.scores[dimension]}%`, background: index === 0 ? accent : `${accent}66` }}
                />
              </span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ModelsPage() {
  const models = getModels();
  const config = getConfig();
  const frontendTop = [...models].sort((a, b) => b.scores.frontend - a.scores.frontend).slice(0, 5);
  const backendTop = [...models].sort((a, b) => b.scores.backend - a.scores.backend).slice(0, 5);
  const frontendBest = bestBy(models, "frontend");
  const backendBest = bestBy(models, "backend");
  const valueBest = bestBy(models, "value");
  const updatedAt = models[0]?.updatedAt ?? "—";
  const priceMedian = (() => {
    const prices = models.map((model) => model.price.input).sort((a, b) => a - b);
    return prices[Math.floor(prices.length / 2)] ?? 0;
  })();

  return (
    <div>
      <PageHeader
        kicker="MODEL INTELLIGENCE · 常驻页面"
        title={
          <>
            谁前端更强，
            <br className="hidden sm:block" />
            谁后端更稳。
          </>
        }
        description="把「强」拆成八个维度：前端、后端、代码、推理、长上下文、中文、工具调用、性价比。打分是编辑基线，不是官方 benchmark；它会被持续校准，但不会被神化。"
      >
        <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-[var(--line)] pt-5">
          <span className="mono text-[10.5px] text-[var(--dim)]">{models.length} 个模型</span>
          <span className="mono text-[10.5px] text-[var(--dim)]">更新于 {updatedAt}</span>
          <span className="mono text-[10.5px] text-[var(--dim)]">单次调整上限 ±3</span>
          <span className="mono text-[10.5px] text-[var(--dim)]">中位输入价 ${priceMedian}/M</span>
        </div>
      </PageHeader>

      <section className="shell">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <HighlightCard label="综合第一" model={models[0]} score={models[0].overall} note={models[0].bestFor} accent="#d9ff43" />
          <HighlightCard label="前端第一" model={frontendBest} score={frontendBest.scores.frontend} note="页面还原、组件拆分与交互细节" accent="#d9ff43" />
          <HighlightCard label="后端第一" model={backendBest} score={backendBest.scores.backend} note="接口、数据库与故障排查" accent="#9b8cff" />
          <HighlightCard label="性价比第一" model={valueBest} score={valueBest.scores.value} note={`输入 ${formatPrice(valueBest.price.input)} / 输出 ${formatPrice(valueBest.price.output)} 每百万 token`} accent="#59e3c4" />
        </div>
      </section>

      <section className="shell mt-16">
        <SectionTitle
          index="01"
          title="前端 vs 后端"
          desc="同一个模型，写落地页和修分布式 Bug 可能是两种水平。"
          right={<span className="mono text-[10px] text-[var(--dim)]">0-100 · 越高越好</span>}
        />
        <div className="grid gap-4 md:grid-cols-2">
          <ComparePanel
            title="前端 · 审美与还原"
            desc="设计稿还原、组件边界、响应式、交互状态与样式细节。"
            models={frontendTop}
            dimension="frontend"
            accent="#d9ff43"
          />
          <ComparePanel
            title="后端 · 架构与排障"
            desc="接口设计、数据库建模、并发、可观测性与复杂 Bug 定位。"
            models={backendTop}
            dimension="backend"
            accent="#9b8cff"
          />
        </div>
        <div className="card mt-4 flex flex-col gap-2 border-l-2 border-l-[var(--acid)] p-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[13px] leading-6 text-[var(--muted)]">
            当前结论：前端首选 <span className="font-medium text-[var(--text)]">{frontendBest.name}</span>，后端首选{" "}
            <span className="font-medium text-[var(--text)]">{backendBest.name}</span>；预算敏感场景优先看{" "}
            <span className="font-medium text-[var(--text)]">{valueBest.name}</span>。
          </p>
          <Link href="/leaderboard" className="mono shrink-0 text-[10px] tracking-[0.1em] text-[var(--acid)]">
            按维度看榜单 →
          </Link>
        </div>
      </section>

      <section className="shell mt-16">
        <SectionTitle
          index="02"
          title="能力雷达"
          desc="每个模型一张八维雷达图；满分 100，越靠外越强。"
        />
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {models.map((model, index) => (
            <div key={model.id} className={`card lift p-5 ${index === 0 ? "border-[rgba(217,255,67,0.25)]" : ""}`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full" style={{ background: vendorTint(model.vendor) }} />
                    <h3 className="text-[15.5px] font-semibold tracking-[-0.02em]">{model.name}</h3>
                    {model.openSource ? <span className="ref-badge">OSS</span> : null}
                  </div>
                  <p className="mt-1 text-[10px] text-[var(--dim)]">
                    {model.vendor} · {formatContext(model.contextWindow)} ctx · 输入 {formatPrice(model.price.input)}/M
                  </p>
                </div>
                <span className="mono text-[24px] leading-none tracking-[-0.05em]">{model.overall}</span>
              </div>

              <div className="mx-auto mt-2 max-w-[230px]">
                <RadarChart scores={model.scores} id={model.id} />
              </div>

              <div className="mt-2 flex flex-wrap gap-1.5">
                {model.strengths.slice(0, 3).map((strength) => (
                  <span key={strength} className="tag">
                    {strength}
                  </span>
                ))}
              </div>

              <div className="mt-4 border-t border-[var(--line)] pt-3">
                <p className="text-[10.5px] leading-5 text-[var(--muted)]">
                  <span className="text-[var(--dim)]">适合：</span>
                  {model.bestFor}
                </p>
                <div className="mt-2 flex flex-wrap gap-3">
                  {model.evidence.slice(0, 2).map((evidence) => (
                    <a
                      key={evidence.url}
                      href={evidence.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mono text-[9px] text-[var(--dim)] underline decoration-[var(--line-2)] underline-offset-2 transition-colors hover:text-[var(--acid)]"
                    >
                      {evidence.title} ↗
                    </a>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="shell mt-16">
        <SectionTitle
          index="03"
          title="完整对比表"
          desc="点击表头排序。黄色高亮为该维度当前最高分。"
        />
        <ModelTable models={models} />
      </section>

      <section className="shell mt-16">
        <SectionTitle index="04" title="打分口径" desc="知道分数怎么来的，比分数本身更重要。" />
        <div className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="grid gap-3 sm:grid-cols-2">
            {DIMENSIONS.filter((dimension) => dimension.key !== "overall").map((dimension) => (
              <div key={dimension.key} className="card p-4">
                <div className="flex items-baseline justify-between">
                  <p className="text-[13px] font-medium">{dimension.label}</p>
                  <span className="mono text-[9px] text-[var(--dim)]">100 分制</span>
                </div>
                <p className="mt-1.5 text-[11px] leading-5 text-[var(--muted)]">{dimension.desc}</p>
              </div>
            ))}
          </div>

          <div className="card p-6">
            <p className="kicker">维护方式</p>
            <div className="prose-cn mt-4">
              <p>
                初始分数由公开榜单与社区反馈整理成编辑基线。之后每周日，编辑模型会读取最近 7 天的日报条目，只对有明确证据的模型提出微调。
              </p>
              <p>
                每一次改动都必须附上原始链接；脚本会校验链接确实来自近期资讯，并把单维度变化截断在 ±3 分以内。没有证据的更新会被直接丢弃。
              </p>
              <p className="!mb-0">
                综合分按右侧权重加权。价格与上下文来自公开 API 定价，可能随官方调整而变化，请以厂商页面为准。
              </p>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-x-5 gap-y-2 border-t border-[var(--line)] pt-4">
              {SCORE_KEYS.map((key) => (
                <div key={key} className="flex items-center justify-between text-[11px]">
                  <span className="text-[var(--muted)]">{SCORE_LABELS[key]}</span>
                  <span className="mono text-[var(--dim)]">{Math.round((config.weights[key] || 0) * 100)}%</span>
                </div>
              ))}
            </div>
            <p className="mt-4 text-[10px] leading-5 text-[var(--dim)]">
              百分比为综合分权重。分数是编辑判断，不是官方评测结论；采购前请用自己的任务集复测。
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
