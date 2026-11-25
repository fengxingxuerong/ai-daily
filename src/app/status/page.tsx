import type { Metadata } from "next";
import Link from "next/link";
import { getMeta, getSourceHealth } from "@/lib/data";
import { formatDateTime } from "@/lib/format";
import { EmptyState, PageHeader, SectionTitle } from "@/components/Layout";

const DESCRIPTION = "AI 日报资讯渠道健康、成功率、AI 含量与最近运行状态。";

export const metadata: Metadata = {
  title: "渠道与运行状态",
  description: DESCRIPTION,
  alternates: { canonical: "/status" },
  openGraph: { url: "/status", title: "渠道与运行状态", description: DESCRIPTION },
};

const statusText = { healthy: "正常", degraded: "空结果", failed: "失败" };

export default function StatusPage() {
  const meta = getMeta();
  const health = getSourceHealth();
  if (!health.sources.length) return <EmptyState title="还没有渠道健康数据" desc="运行一次 npm run sources:check 或完整 pipeline 后，这里会出现逐源状态。" />;

  const sources = [...health.sources].sort((a, b) => {
    const rank = { failed: 0, degraded: 1, healthy: 2 };
    return rank[a.status] - rank[b.status] || a.name.localeCompare(b.name, "zh-CN");
  });
  const counts = {
    healthy: sources.filter((source) => source.status === "healthy").length,
    degraded: sources.filter((source) => source.status === "degraded").length,
    failed: sources.filter((source) => source.status === "failed").length,
  };

  return (
    <div>
      <PageHeader
        kicker="SOURCE HEALTH · OPERATIONS"
        title="渠道与运行状态"
        description="逐源记录抓取结果、内容产出、AI 相关比例和连续失败次数。空结果不等于接口失败，但会单独标出，避免把没内容当成正常更新。"
      >
        <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-[var(--line)] pt-5">
          <span className="mono text-[10.5px] text-[var(--dim)]">最近日报 {meta.lastReportDate || "尚未生成"}</span>
          <span className="mono text-[10.5px] text-[var(--dim)]">最近运行 {formatDateTime(meta.lastRunAt)}</span>
          <span className="mono text-[10.5px] text-[var(--dim)]">来源错误 {meta.lastRun?.errors ?? 0}</span>
          <Link href="/api/v1/source-health.json" className="mono text-[10.5px] text-[var(--acid)]">JSON API →</Link>
        </div>
      </PageHeader>

      <section className="shell mt-12">
        <SectionTitle index="01" title="健康概览" desc={`健康数据更新时间：${formatDateTime(health.updatedAt)}`} />
        <div className="grid gap-3 sm:grid-cols-3">
          {([
            ["healthy", "正常渠道", "text-[var(--acid)]"],
            ["degraded", "空结果渠道", "text-[#ffcf85]"],
            ["failed", "失败渠道", "text-[#ff9b9b]"],
          ] as const).map(([key, label, color]) => (
            <div key={key} className="card p-5">
              <p className="kicker">{label}</p>
              <p className={`mono mt-3 text-[24px] leading-none ${color}`}>{counts[key]}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="shell mt-14">
        <SectionTitle index="02" title="逐源明细" desc="AI 含量为抓取结果中通过 AI 相关性关键词筛选的比例；成功率按历史尝试次数计算。" />
        <div className="table-wrap">
          <table className="model-table !min-w-[900px]">
            <thead>
              <tr>
                <th className="!text-left">渠道</th>
                <th className="!text-left">状态</th>
                <th className="!text-right">本次条数</th>
                <th className="!text-right">AI 含量</th>
                <th className="!text-right">成功率</th>
                <th className="!text-right">连续失败</th>
                <th className="!text-left">最后成功</th>
                <th className="!text-right">耗时</th>
              </tr>
            </thead>
            <tbody>
              {sources.map((source) => (
                <tr key={source.id}>
                  <td className="!text-left">
                    <span className="block font-medium">{source.name}</span>
                    <span className="mono mt-1 block text-[9px] text-[var(--dim)]">{source.id}{source.active ? "" : " · 未启用"}</span>
                  </td>
                  <td className="!text-left">
                    <span className={source.status === "healthy" ? "text-[var(--acid)]" : source.status === "failed" ? "text-[#ff9b9b]" : "text-[#ffcf85]"}>
                      {statusText[source.status]}
                    </span>
                    {source.lastError ? <span className="mt-1 block max-w-[220px] truncate text-[9px] text-[var(--dim)]" title={source.lastError}>{source.lastError}</span> : null}
                  </td>
                  <td className="!text-right mono">{source.fetched}</td>
                  <td className="!text-right mono">{Math.round(source.aiRatio * 100)}%</td>
                  <td className="!text-right mono">{Math.round(source.successRate * 100)}%</td>
                  <td className="!text-right mono">{source.consecutiveFailures}</td>
                  <td className="!text-left text-[var(--muted)]">{source.lastSuccessAt ? formatDateTime(source.lastSuccessAt) : "暂无"}</td>
                  <td className="!text-right mono">{(source.durationMs / 1000).toFixed(1)}s</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
