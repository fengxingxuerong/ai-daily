import type { Metadata } from "next";
import Link from "next/link";
import { getInsights } from "@/lib/data";
import { formatDateTime } from "@/lib/format";
import { EmptyState, PageHeader, SectionTitle } from "@/components/Layout";

const DESCRIPTION = "AI 资讯话题趋势、热度变化与跨来源事件时间线。";

export const metadata: Metadata = {
  title: "趋势与事件时间线",
  description: DESCRIPTION,
  alternates: { canonical: "/trends" },
  openGraph: { url: "/trends", title: "趋势与事件时间线", description: DESCRIPTION },
};

export default function TrendsPage() {
  const insights = getInsights();
  if (!insights.trends.length && !insights.events.length) {
    return <EmptyState title="趋势数据还在积累" desc="日报积累后，这里会自动生成话题趋势和事件时间线。" />;
  }
  const maxCount = Math.max(1, ...insights.trends.map((trend) => trend.count));

  return (
    <div>
      <PageHeader
        kicker="SIGNALS · TOPICS · EVENTS"
        title="哪些话题正在升温"
        description="话题按最近七天与前一周期对比；事件按多来源报道、时间进展和影响度排序。热度是编辑信号，不等于事实真伪。"
      >
        <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-[var(--line)] pt-5">
          <span className="mono text-[10.5px] text-[var(--dim)]">{insights.trends.length} 个话题</span>
          <span className="mono text-[10.5px] text-[var(--dim)]">{insights.events.length} 个事件</span>
          <Link href="/weekly" className="mono text-[10.5px] text-[var(--acid)]">打开每周简报 →</Link>
        </div>
      </PageHeader>

      <section className="shell mt-12">
        <SectionTitle index="01" title="话题趋势" desc="count 为近七天出现次数，change 为相对前七天的变化。" />
        <div className="grid gap-3 md:grid-cols-2">
          {insights.trends.map((trend) => (
            <div key={trend.topic} className="card min-w-0 p-5">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[13px] font-semibold">{trend.topic}</span>
                <span className={`mono text-[11px] ${trend.change > 0 ? "text-[var(--acid)]" : "text-[var(--muted)]"}`}>
                  {trend.change > 0 ? `+${trend.change}` : trend.change}
                </span>
              </div>
              <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-[var(--line)]">
                <div className="h-full rounded-full bg-[var(--acid)]" style={{ width: `${Math.max(4, (trend.count / maxCount) * 100)}%` }} />
              </div>
              <p className="mono mt-2 text-[9px] text-[var(--dim)]">近 7 天 {trend.count} · 前 7 天 {trend.previousCount}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="shell mt-16" id="events">
        <SectionTitle index="02" title="事件时间线" desc="同一事件的多来源报道与后续进展合并展示，点击条目跳转原文。" />
        <div className="grid gap-4 lg:grid-cols-2">
          {insights.events.map((event) => (
            <article key={event.id} className="card min-w-0 p-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="ref-badge">{event.sourceCount} 源</span>
                <span className="mono text-[9px] text-[var(--dim)]">首次 {formatDateTime(event.firstSeenAt)}</span>
                <span className="mono text-[9px] text-[var(--dim)]">最近 {formatDateTime(event.lastSeenAt)}</span>
              </div>
              <h3 className="mt-3 text-[15px] font-semibold leading-6">{event.title}</h3>
              <p className="mt-2 text-[12px] leading-6 text-[var(--muted)]">{event.summary}</p>
              <p className="mt-3 rounded-lg border border-[var(--line)] bg-black/20 px-3 py-2 text-[10.5px] leading-5 text-[var(--muted)]">{event.judgment.text}</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div>
                  <p className="kicker">影响维度</p>
                  <ul className="mt-1.5 space-y-1 text-[10.5px] leading-5 text-[var(--muted)]">
                    {event.impact.map((value) => <li key={value}>· {value}</li>)}
                  </ul>
                </div>
                <div>
                  <p className="kicker">下一信号</p>
                  <ul className="mt-1.5 space-y-1 text-[10.5px] leading-5 text-[var(--muted)]">
                    {event.nextSignal.map((value) => <li key={value}>· {value}</li>)}
                  </ul>
                </div>
              </div>
              <div className="mt-4 space-y-2 border-t border-[var(--line)] pt-3">
                {event.items.map((item) => (
                  <a key={item.key} href={item.url} target="_blank" rel="noopener noreferrer" className="group flex items-start justify-between gap-3">
                    <span className="min-w-0">
                      <span className="mono block text-[9px] text-[var(--dim)]">{item.date} · {item.sourceName}</span>
                      <span className="mt-0.5 block text-[11.5px] leading-5 text-[var(--muted)] group-hover:text-[var(--acid)]">{item.title}</span>
                    </span>
                    <span className="mono shrink-0 text-[9px] text-[var(--dim)]">↗</span>
                  </a>
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
