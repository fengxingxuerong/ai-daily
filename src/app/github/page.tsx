import type { Metadata } from "next";
import Link from "next/link";
import { getGithubTrends } from "@/lib/data";
import { compactNumber, formatDateTime } from "@/lib/format";
import { EmptyState, PageHeader, SectionTitle } from "@/components/Layout";

const DESCRIPTION = "GitHub AI 开源项目 Star 增速榜：新项目、热榜与精确历史快照差值。";

export const metadata: Metadata = {
  title: "GitHub AI Star 增速",
  description: DESCRIPTION,
  alternates: { canonical: "/github" },
  openGraph: { url: "/github", title: "GitHub AI Star 增速", description: DESCRIPTION },
};

function delta(value: number | null) {
  if (value === null) return "—";
  return value > 0 ? `+${compactNumber(value)}` : compactNumber(value);
}

export default function GithubPage() {
  const trends = getGithubTrends();
  const repos = trends.repos.filter((repo) => repo.active);
  if (!repos.length) return <EmptyState title="GitHub 趋势还没有快照" desc="运行 npm run github:refresh 或完整 pipeline 后，这里会出现项目与 Star 数据。" />;
  const withDaily = repos.filter((repo) => repo.change24h !== null).length;

  return (
    <div>
      <PageHeader
        kicker="GITHUB AI · STAR MOMENTUM"
        title="哪些开源项目正在涨"
        description="聚合 GitHub 新项目与每日热榜，保存总 Star 快照。24h/7d 只在历史窗口足够接近时展示精确差值，没有快照时显示 —，不做估算。"
      >
        <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-[var(--line)] pt-5">
          <span className="mono text-[10.5px] text-[var(--dim)]">{repos.length} 个活跃项目</span>
          <span className="mono text-[10.5px] text-[var(--dim)]">{withDaily} 个可计算 24h 增速</span>
          <span className="mono text-[10.5px] text-[var(--dim)]">快照 {formatDateTime(trends.generatedAt)}</span>
          <Link href="/api/v1/github-trends.json" className="mono text-[10.5px] text-[var(--acid)]">JSON API →</Link>
        </div>
      </PageHeader>

      <section className="shell mt-12">
        <SectionTitle index="01" title="Star 增速榜" desc="今日新增来自 GitHub Trending；24h/7d 来自每日快照的精确差值。" />
        <div className="table-wrap">
          <table className="model-table !min-w-[900px]">
            <thead>
              <tr>
                <th className="!text-left">项目</th>
                <th className="!text-right">总 Star</th>
                <th className="!text-right">今日</th>
                <th className="!text-right">24h</th>
                <th className="!text-right">7d</th>
                <th className="!text-left">语言</th>
                <th className="!text-left">来源</th>
              </tr>
            </thead>
            <tbody>
              {repos.map((repo) => (
                <tr key={repo.fullName}>
                  <td className="!text-left">
                    <a href={repo.url} target="_blank" rel="noopener noreferrer" className="font-medium text-[var(--text)] hover:text-[var(--acid)]">{repo.fullName}</a>
                    <span className="mt-1 block max-w-[420px] text-[10.5px] leading-5 text-[var(--muted)]">{repo.description || "暂无简介"}</span>
                  </td>
                  <td className="!text-right mono">{repo.stars === null ? "—" : compactNumber(repo.stars)}</td>
                  <td className="!text-right mono text-[var(--acid)]">{repo.starsToday === null ? "—" : `+${compactNumber(repo.starsToday)}`}</td>
                  <td className={`!text-right mono ${(repo.change24h || 0) > 0 ? "text-[var(--acid)]" : ""}`}>{delta(repo.change24h)}</td>
                  <td className={`!text-right mono ${(repo.change7d || 0) > 0 ? "text-[var(--acid)]" : ""}`}>{delta(repo.change7d)}</td>
                  <td className="!text-left text-[var(--muted)]">{repo.language || "—"}</td>
                  <td className="!text-left text-[var(--muted)]">{repo.sourceName}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
