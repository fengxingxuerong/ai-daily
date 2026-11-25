import type { Metadata } from "next";
import Link from "next/link";
import { getInsights } from "@/lib/data";
import { EmptyState, PageHeader, SectionTitle } from "@/components/Layout";
import { StoryCard } from "@/components/StoryCard";

const DESCRIPTION = "AI 日报每周精选：按事件去重，回顾本周最重要的模型、产品、开源与研究进展。";

export const metadata: Metadata = {
  title: "每周 AI 简报",
  description: DESCRIPTION,
  alternates: { canonical: "/weekly" },
  openGraph: { url: "/weekly", title: "每周 AI 简报", description: DESCRIPTION },
};

export default function WeeklyPage() {
  const weekly = getInsights().weekly[0];
  if (!weekly) return <EmptyState title="周报还在积累" desc="至少积累一天日报后，这里会自动生成第一份每周简报。" />;

  return (
    <div>
      <PageHeader
        kicker={`WEEKLY BRIEF · ${weekly.weekStart} / ${weekly.weekEnd}`}
        title={weekly.headline}
        description={weekly.overview}
      >
        <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-[var(--line)] pt-5">
          <span className="mono text-[10.5px] text-[var(--dim)]">{weekly.itemCount} 条去重资讯</span>
          <span className="mono text-[10.5px] text-[var(--dim)]">{Object.keys(weekly.categories).length} 个分类</span>
          <Link href="/trends" className="mono text-[10.5px] text-[var(--acid)]">查看话题趋势与事件时间线 →</Link>
        </div>
      </PageHeader>

      <section className="shell mt-12">
        <SectionTitle index="01" title="本周必读" desc="按影响度从本周日报中选出；同一原文链接只出现一次。" />
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {weekly.topItems.map((item, index) => <StoryCard key={item.key} item={item} index={index} />)}
        </div>
      </section>

      <section className="shell mt-16">
        <SectionTitle index="02" title="分类分布" desc="用于快速判断本周信息增量集中在哪里。" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Object.entries(weekly.categories).map(([category, count]) => (
            <div key={category} className="card flex items-center justify-between p-5">
              <span className="text-[13px] font-medium">{category}</span>
              <span className="mono text-[18px] text-[var(--acid)]">{count}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
