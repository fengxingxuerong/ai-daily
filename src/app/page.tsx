import Link from "next/link";
import { getLatestReport, getModels, getReports } from "@/lib/data";
import { formatDateTime, issueNumber } from "@/lib/format";
import { EmptyState, SectionTitle } from "@/components/Layout";
import { MiniLeaderboard, SourceBreakdown } from "@/components/MiniLeaderboard";
import { ReportFeed } from "@/components/ReportFeed";
import { StoryCard } from "@/components/StoryCard";
import type { ModelEntry, ReportItem } from "@/lib/types";

function DimensionTop({ models, dimension, label }: { models: ModelEntry[]; dimension: "frontend" | "backend"; label: string }) {
  const top = [...models].sort((a, b) => b.scores[dimension] - a.scores[dimension]).slice(0, 3);
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <p className="mono text-[10px] uppercase tracking-[0.16em] text-[var(--dim)]">{label}</p>
        <span className="mono text-[9px] text-[var(--dim)]">TOP 3</span>
      </div>
      <div className="mt-3 space-y-3">
        {top.map((model, index) => (
          <div key={model.id} className="flex items-center gap-3">
            <span className="mono w-4 text-[10px] text-[var(--dim)]">{index + 1}</span>
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline justify-between gap-2">
                <span className="truncate text-[13px]">{model.name}</span>
                <span className="mono text-[12px] text-[var(--acid)]">{model.scores[dimension]}</span>
              </span>
              <span className="mt-1.5 block h-[2px] overflow-hidden rounded-sm bg-[var(--line)]">
                <span
                  className="block h-full bg-[var(--acid)]"
                  style={{ width: `${model.scores[dimension]}%`, opacity: 0.8 }}
                />
              </span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function HomePage() {
  const report = getLatestReport();
  if (!report) {
    return (
      <EmptyState
        title="还没有生成第一期日报"
        desc="先配置 .env.local 中的 LLM_API_KEY，然后运行一次抓取流水线，页面就会自动出现。"
      />
    );
  }

  const models = getModels();
  const reports = getReports();
  const [year, month, day] = report.date.split("-");
  const topStories = report.topStoryIds
    .map((id) => report.items.find((item) => item.id === id))
    .filter((item): item is ReportItem => Boolean(item));
  const stories = (topStories.length ? topStories : report.items.slice(0, 3)).slice(0, 3);
  const sourceCount = Object.keys(report.stats.sources).length;

  return (
    <div>
      <section className="shell pt-10 sm:pt-14">
        <div className="hero rise">
          <div className="hero-date" aria-hidden="true">
            {month}.{day}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="kicker">AI DAILY · ISSUE {issueNumber(reports.length)}</span>
            <span className="ref-badge">{report.generatedBy === "llm" ? "LLM 自动编辑" : "自动摘录模式"}</span>
          </div>
          <h1 className="hero-title mt-6">{report.headline}</h1>
          <p className="hero-overview">{report.overview}</p>
          <div className="hero-meta">
            <span>{year}.{month}.{day}</span>
            <span>{report.items.length} 条精选</span>
            <span>{sourceCount} 个来源</span>
            <span>抓取 {report.stats.fetched} 条</span>
            <span>生成于 {formatDateTime(report.generatedAt)}</span>
            <span>{report.generatedBy === "llm" ? `主编 ${report.model}` : "未接入编辑模型"}</span>
          </div>
        </div>
      </section>

      <section className="shell mt-14">
        <SectionTitle
          index="01"
          title="今日必读"
          desc="按影响度与信息增量选出的三条，不代表投资或采购建议。"
          right={
            <Link href={`/archive/${report.date}`} className="mono text-[10px] tracking-[0.1em] text-[var(--muted)] transition-colors hover:text-[var(--acid)]">
              本期固定链接 →
            </Link>
          }
        />
        <div className="grid gap-4 md:grid-cols-3">
          {stories.map((item, index) => (
            <StoryCard key={item.id} item={item} index={index} />
          ))}
        </div>
      </section>

      <section className="shell mt-16">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0">
            <SectionTitle
              index="02"
              title="全部资讯"
              desc={`共 ${report.items.length} 条，按影响度排序。点击标题跳转原文。`}
            />
            <ReportFeed items={report.items} />
          </div>

          <aside className="no-scrollbar flex flex-col gap-4 lg:sticky lg:top-[84px] lg:max-h-[calc(100vh-100px)] lg:self-start lg:overflow-y-auto lg:pb-4">
            <MiniLeaderboard models={models} />
            <SourceBreakdown sourceCounts={report.stats.sources} />
            <div className="side-card">
              <p className="side-title">这个站点怎么运转</p>
              <p className="mt-3 text-[12px] leading-6 text-[var(--muted)]">
                每天 07:00 自动抓取公开来源，去重后交给 LLM 选稿、写摘要，再提交到仓库触发部署。模型榜每周依据新资讯校准一次。
              </p>
              <Link href="/about" className="mono mt-4 inline-flex text-[10px] tracking-[0.1em] text-[var(--acid)]">
                查看流水线 →
              </Link>
            </div>
          </aside>
        </div>
      </section>

      <section className="shell mt-20">
        <div className="card relative overflow-hidden p-7 sm:p-9">
          <div
            className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full opacity-60 blur-3xl"
            style={{ background: "radial-gradient(circle, rgba(217,255,67,0.18), transparent 70%)" }}
            aria-hidden="true"
          />
          <div className="relative grid gap-10 md:grid-cols-[1.1fr_1fr]">
            <div>
              <p className="kicker">MODEL INTELLIGENCE</p>
              <h2 className="mt-4 max-w-[420px] text-[clamp(26px,3.4vw,38px)] font-semibold leading-[1.15] tracking-[-0.035em]">
                前端好用，还是后端更厉害？
              </h2>
              <p className="mt-4 max-w-[440px] text-[13px] leading-7 text-[var(--muted)]">
                「强」不是一维的。前端拼审美与还原，后端拼架构与排障，中文、长上下文、工具调用和价格又是另一套账。我们把它们拆成八个维度，持续维护。
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/models"
                  className="inline-flex items-center gap-2 rounded-full bg-[var(--acid)] px-4 py-2 text-[12px] font-semibold text-[#080809] transition-opacity hover:opacity-90"
                >
                  打开能力矩阵 <span>→</span>
                </Link>
                <Link
                  href="/leaderboard"
                  className="inline-flex items-center gap-2 rounded-full border border-[var(--line-2)] px-4 py-2 text-[12px] text-[var(--muted)] transition-colors hover:text-[var(--text)]"
                >
                  看智能榜单
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-8">
              <DimensionTop models={models} dimension="frontend" label="前端" />
              <DimensionTop models={models} dimension="backend" label="后端" />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
