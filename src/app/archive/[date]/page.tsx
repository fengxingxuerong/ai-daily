import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getModels, getReport, getReports } from "@/lib/data";
import { formatDateCN, formatDateTime, issueNumber } from "@/lib/format";
import { MiniLeaderboard, SourceBreakdown } from "@/components/MiniLeaderboard";
import { ReportFeed } from "@/components/ReportFeed";
import { StoryCard } from "@/components/StoryCard";
import { SectionTitle } from "@/components/Layout";
import { SITE_NAME, SITE_URL, absoluteUrl } from "@/lib/site";
import type { ReportItem } from "@/lib/types";

type PageProps = { params: Promise<{ date: string }> };

// JSON-LD 内联进 <script> 前必须转义 `<`：标题来自抓取内容与模型改写，
// 一旦出现 `</script>` 就会提前闭合标签。
function serializeJsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

export function generateStaticParams() {
  return getReports().map((report) => ({ date: report.date }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { date } = await params;
  const report = getReport(date);
  if (!report) return { title: "日报未找到" };
  return {
    title: `${date} 日报`,
    description: report.overview,
    alternates: { canonical: `/archive/${date}` },
    openGraph: {
      type: "article",
      url: `/archive/${date}`,
      title: report.headline,
      description: report.overview,
      publishedTime: report.generatedAt,
      authors: [report.generatedBy === "llm" ? report.model : "AI 日报编辑部"],
      tags: [...new Set(report.items.map((item) => item.category))],
    },
    twitter: {
      card: "summary_large_image",
      title: report.headline,
      description: report.overview,
    },
  };
}

export default async function ReportDetailPage({ params }: PageProps) {
  const { date } = await params;
  const report = getReport(date);
  if (!report) notFound();

  const reports = getReports();
  const index = reports.findIndex((item) => item.date === date);
  const issue = issueNumber(reports.length - Math.max(0, index));
  const previous = reports[index + 1];
  const next = reports[index - 1];
  const models = getModels();

  const topStories = report.topStoryIds
    .map((id) => report.items.find((item) => item.id === id))
    .filter((item): item is ReportItem => Boolean(item));
  const stories = (topStories.length ? topStories : report.items.slice(0, 3)).slice(0, 3);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: report.headline,
    description: report.overview,
    datePublished: report.generatedAt,
    dateModified: report.generatedAt,
    inLanguage: "zh-CN",
    url: absoluteUrl(`/archive/${date}`),
    mainEntityOfPage: absoluteUrl(`/archive/${date}`),
    isAccessibleForFree: true,
    articleSection: [...new Set(report.items.map((item) => item.category))],
    author: { "@type": "Organization", name: report.generatedBy === "llm" ? `AI 日报编辑部（${report.model}）` : "AI 日报编辑部" },
    publisher: { "@type": "Organization", name: SITE_NAME, url: SITE_URL },
  };

  return (
    <div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
      <section className="shell pt-10 sm:pt-14">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/archive" className="mono text-[10px] tracking-[0.12em] text-[var(--muted)] transition-colors hover:text-[var(--acid)]">
            ← 返回归档
          </Link>
          <span className="ref-badge">ISSUE {issue}</span>
        </div>

        <div className="mt-8">
          <p className="kicker">{formatDateCN(date)}</p>
          <h1 className="hero-title mt-5">{report.headline}</h1>
          <p className="hero-overview">{report.overview}</p>
          <div className="hero-meta">
            <span>{report.date}</span>
            <span>{report.items.length} 条精选</span>
            <span>{Object.keys(report.stats.sources).length} 个来源</span>
            <span>生成于 {formatDateTime(report.generatedAt)}</span>
            <span>{report.generatedBy === "llm" ? `主编 ${report.model}` : "自动摘录模式"}</span>
          </div>
        </div>
      </section>

      <section className="shell mt-12">
        <SectionTitle index="01" title="当日重点" desc="按影响度与信息增量选出的三条。" />
        <div className="grid gap-4 md:grid-cols-3">
          {stories.map((item, storyIndex) => (
            <StoryCard key={item.id} item={item} index={storyIndex} date={report.date} />
          ))}
        </div>
      </section>

      <section className="shell mt-14">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0">
            <SectionTitle index="02" title="全部条目" desc={`共 ${report.items.length} 条，按影响度排序。`} />
            <ReportFeed items={report.items} date={report.date} />
          </div>
          <aside className="flex flex-col gap-4 lg:sticky lg:top-[84px] lg:self-start">
            <MiniLeaderboard models={models} />
            <SourceBreakdown sourceCounts={report.stats.sources} />
          </aside>
        </div>
      </section>

      <section className="shell mt-14">
        <div className="flex flex-col justify-between gap-4 border-t border-[var(--line)] pt-6 sm:flex-row">
          {previous ? (
            <Link href={`/archive/${previous.date}`} className="group">
              <p className="mono text-[9px] tracking-[0.12em] text-[var(--dim)]">← 更早一期</p>
              <p className="mt-1.5 max-w-[420px] text-[13px] text-[var(--muted)] transition-colors group-hover:text-[var(--acid)]">
                {previous.date} · {previous.headline}
              </p>
            </Link>
          ) : (
            <span />
          )}
          {next ? (
            <Link href={`/archive/${next.date}`} className="group sm:text-right">
              <p className="mono text-[9px] tracking-[0.12em] text-[var(--dim)]">更新一期 →</p>
              <p className="mt-1.5 max-w-[420px] text-[13px] text-[var(--muted)] transition-colors group-hover:text-[var(--acid)]">
                {next.date} · {next.headline}
              </p>
            </Link>
          ) : (
            <span />
          )}
        </div>
      </section>
    </div>
  );
}
