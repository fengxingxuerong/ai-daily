import type { Metadata } from "next";
import { getAllItems } from "@/lib/data";
import { getNewsFacets, parseNewsQuery } from "@/lib/news-query";
import { SITE_URL } from "@/lib/site";
import { SubscriptionBuilder } from "@/components/SubscriptionBuilder";

export const metadata: Metadata = {
  title: "订阅与开放接口", description: "定制 AI 资讯 RSS、JSON Feed，导出 OPML 与 Markdown，试用公开 API。",
  alternates: { canonical: "/subscribe" }, openGraph: { url: "/subscribe" },
};

export default async function SubscribePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const input = await searchParams;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(input)) if (typeof value === "string") params.set(key, value);
  return <div className="shell subscribe-page">
    <header className="subscribe-header"><h1>你的关注，<br />不必每天重新找。</h1><p>把日报带进你习惯的阅读器和笔记工具。按分类、来源或关键词订阅，保留每条信息的出处。</p></header>
    <div className="subscription-quick-links"><a href="/feed.xml"><strong>整期日报 RSS</strong><span>每期一条，适合每天快速扫读</span></a><a href="/feeds.opml"><strong>下载 OPML 目录</strong><span>整期、全部资讯与各分类，一次导入阅读器</span></a></div>
    <SubscriptionBuilder facets={getNewsFacets(getAllItems(60))} siteUrl={SITE_URL} initial={parseNewsQuery(params) || {}} />
  </div>;
}
