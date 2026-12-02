import type { Metadata } from "next";
import Link from "next/link";
import { getRecentItems, getSourceHealth } from "@/lib/data";
import { formatDateTime } from "@/lib/format";
import { PageHeader, SectionTitle } from "@/components/Layout";
import { ReportFeed } from "@/components/ReportFeed";

const DESCRIPTION = "B 站 AI 视频与热榜内容频道，聚合最近七天通过 AI 相关性筛选的视频。";

export const metadata: Metadata = {
  title: "B 站 AI 频道",
  description: DESCRIPTION,
  alternates: { canonical: "/bilibili" },
  openGraph: { url: "/bilibili", title: "B 站 AI 频道", description: DESCRIPTION },
};

export default function BilibiliPage() {
  const items = getRecentItems({ source: "bilibili", days: 7, limit: 60 });
  const health = getSourceHealth().sources.find((source) => source.id === "bilibili");
  return (
    <div>
      <PageHeader
        kicker="BILIBILI · AI VIDEO RADAR"
        title="B 站 AI 频道"
        description="聚合全站热榜、科技区热榜、热门视频与 AI 大模型搜索；只保留通过 AI 相关性筛选的内容。"
      >
        <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-[var(--line)] pt-5">
          <span className="mono text-[10.5px] text-[var(--dim)]">最近 7 天 · {items.length} 条</span>
          <span className="mono text-[10.5px] text-[var(--dim)]">每日固定保留 2 个入选名额</span>
          {health ? <span className="mono text-[10.5px] text-[var(--muted)]">渠道状态 · {health.status} · 最近抓取 {formatDateTime(health.lastAttemptAt)}</span> : null}
        </div>
      </PageHeader>

      <section className="shell mt-12">
        <SectionTitle index="01" title="视频与讨论" desc="按日报入选记录展示；点击标题跳转 B 站原文。" right={<Link href="/" className="mono text-[10px] text-[var(--acid)]">回到今日日报 →</Link>} />
        {items.length ? <ReportFeed items={items} /> : <div className="feed-empty">
          <h2 className="text-[18px] font-semibold text-[var(--text)]">最近七天暂无入选视频</h2>
          <p className="mt-3">频道已接入；下一次采集到符合条件的 AI 视频后会自动显示。</p>
          <Link href="/archive" className="text-control mt-3">查看历史日报中的内容</Link>
        </div>}
      </section>
    </div>
  );
}
