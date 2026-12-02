import Link from "next/link";
import { getLatestReport, getModels, getReports, getInsights, getSourceHealth } from "@/lib/data";
import { formatDateTime, formatDateCN, issueNumber } from "@/lib/format";
import { EmptyState, SectionTitle } from "@/components/Layout";
import { BenchmarkShowcase } from "@/components/BenchmarkShowcase";
import { MiniLeaderboard } from "@/components/MiniLeaderboard";
import { ReportFeed } from "@/components/ReportFeed";
import { StoryCard } from "@/components/StoryCard";
import { IssueActions } from "@/components/IssueActions";
import { EditionOverview } from "@/components/EditionOverview";
import type { ReportItem } from "@/lib/types";

export default function HomePage() {
  const report = getLatestReport();
  if (!report) return <EmptyState title="还没有生成第一期日报" desc="先配置 .env.local 中的 LLM_API_KEY，然后运行一次抓取流水线，页面就会自动出现。" />;
  const models = getModels();
  const reports = getReports();
  const insights = getInsights();
  const health = getSourceHealth();
  const activeSources = health.sources.filter((source) => source.active);
  const healthySources = activeSources.filter((source) => source.status === "healthy").length;
  const topStories = report.topStoryIds.map((id) => report.items.find((item) => item.id === id)).filter((item): item is ReportItem => Boolean(item));
  const stories = (topStories.length ? topStories : report.items.slice(0, 3)).slice(0, 3);
  const minutes = Math.max(1, Math.ceil(report.items.reduce((sum, item) => sum + item.title.length + item.summary.length, 0) / 450));
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const stale = report.date !== today;

  return <div className="daily-home">
    <section className="shell edition-header">
      <div className="edition-masthead">
        <div><span className="mono">第 {issueNumber(reports.length)} 期</span><time dateTime={report.date}>{formatDateCN(report.date)}</time></div>
        <div><Link href="/weekly">每周简报</Link><Link href="/subscribe">订阅与开放接口</Link></div>
      </div>
      <div className="edition-intro">
        <div className="edition-main">
          <h1>{report.headline}</h1>
          <EditionOverview text={report.overview} />
          <div className="edition-byline"><span>{report.items.length} 条精选</span><span>{Object.keys(report.stats.sources).length} 个来源</span><span>{report.generatedBy === "llm" ? "模型编辑" : "自动摘录"}</span><span>生成于 {formatDateTime(report.generatedAt)}</span></div>
        </div>
        <IssueActions date={report.date} ids={report.items.map((item) => item.id)} minutes={minutes} />
      </div>
      {stale ? <p className="edition-notice">当前展示最新已生成的 {report.date} 期。<Link href="/status">查看更新状态</Link></p> : null}
    </section>

    <section className="shell edition-highlights" aria-labelledby="highlights-title">
      <div className="edition-section-heading"><h2 id="highlights-title">本期重点</h2><Link href={`/archive/${report.date}`}>本期固定链接 <span aria-hidden="true">↗</span></Link></div>
      <div className="front-stories">
        {stories.map((item, index) => <StoryCard key={item.id} item={item} index={index} date={report.date} variant={index === 0 ? "lead" : "brief"} />)}
      </div>
    </section>

    <section id="news-feed" className="shell edition-news">
      <div className="edition-content-grid">
        <div className="min-w-0">
          <SectionTitle title="资讯编辑台" desc="按你的关注筛选，读完的留在记录里。点击标题阅读原文。" />
          <ReportFeed items={report.items} date={report.date} />
        </div>
        <aside className="edition-rail" aria-label="趋势、基准与订阅">
          {insights.trends.length ? <section className="rail-section">
            <div className="rail-heading"><h2>七日话题</h2><Link href="/trends">全部趋势</Link></div>
            <p className="rail-caption">截至 {insights.generatedAt.slice(0, 10)} 的归档统计</p>
            <ol className="rail-trends">{insights.trends.slice(0, 5).map((trend, index) => <li key={trend.topic}>
              <span className="mono rail-rank">{String(index + 1).padStart(2, "0")}</span>
              <Link href={`/subscribe?include=${encodeURIComponent(trend.topic)}`}>{trend.topic}</Link>
              <span className="mono">{trend.count} 条</span><span className="mono rail-change">{trend.change > 0 ? "+" : ""}{trend.change}</span>
            </li>)}</ol>
          </section> : null}
          <MiniLeaderboard models={models} />
          <section className="rail-section">
            <h2>把日报带走</h2><p>在阅读器里订阅关注的话题，或下载摘要保存到笔记。</p>
            <Link href="/subscribe" className="rail-action">定制 RSS / JSON Feed <span aria-hidden="true">↗</span></Link>
            <div className="rail-link-row"><a href="/feed.xml">整期 RSS</a><a href="/feeds.opml">OPML</a><a href={`/api/v1/daily/${report.date}.md`}>Markdown</a></div>
          </section>
          <section className="rail-section">
            <div className="rail-heading"><h2>来源与状态</h2><Link href="/status">查看详情</Link></div>
            <p>{healthySources} / {activeSources.length} 个启用渠道在最近一次采集中正常。</p>
            <p className="rail-caption">{Object.entries(report.stats.sources).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([name, count]) => `${name} ${count}`).join(" · ")}</p>
          </section>
          {reports.length > 1 ? <section className="rail-section"><h2>往期回看</h2>{reports.slice(1, 4).map((entry) => <Link key={entry.date} href={`/archive/${entry.date}`} className="rail-archive"><time className="mono">{entry.date}</time><span>{entry.headline}</span></Link>)}</section> : null}
        </aside>
      </div>
    </section>

    <section className="shell edition-benchmarks">
      <div className="benchmark-intro">
        <div><h2>从资讯，到模型选择。</h2><p>代码、推理、工具调用分开看。每项成绩保留独立评测来源、模式和日期，缺少成绩的型号不参与综合排名。</p><div className="rail-link-row"><Link href="/models">打开能力矩阵</Link><Link href="/leaderboard">查看基准榜单</Link></div></div>
        <BenchmarkShowcase models={models} />
      </div>
    </section>
  </div>;
}
