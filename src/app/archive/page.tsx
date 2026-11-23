import type { Metadata } from "next";
import Link from "next/link";
import { getReports } from "@/lib/data";
import { formatDateTime, formatMonthCN, formatShort, issueNumber, monthOf } from "@/lib/format";
import { EmptyState, PageHeader } from "@/components/Layout";

const DESCRIPTION = "按日期浏览 AI 日报的历史归档，每一期都保留固定链接与当时的编辑判断。";

export const metadata: Metadata = {
  title: "日报归档",
  description: DESCRIPTION,
  alternates: { canonical: "/archive" },
  openGraph: { url: "/archive", title: "日报归档", description: DESCRIPTION },
};

export default function ArchivePage() {
  const reports = getReports();
  if (!reports.length) {
    return (
      <EmptyState
        title="归档还是空的"
        desc="运行一次抓取流水线后，这里会自动按月份整理每一期日报。"
      />
    );
  }

  const total = reports.length;
  const groups = new Map<string, typeof reports>();
  for (const report of reports) {
    const month = monthOf(report.date);
    if (!groups.has(month)) groups.set(month, []);
    groups.get(month)!.push(report);
  }

  return (
    <div>
      <PageHeader
        kicker="ARCHIVE · 全部日报"
        title={
          <>
            每一天，
            <br className="hidden sm:block" />
            都留一份底稿。
          </>
        }
        description="日报不会被静默改写。每一期都保留固定的日期链接，方便回看当时发生了什么、编辑模型是怎么判断的。"
      >
        <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-[var(--line)] pt-5">
          <span className="mono text-[10.5px] text-[var(--dim)]">{total} 期日报</span>
          <span className="mono text-[10.5px] text-[var(--dim)]">最新 {reports[0].date}</span>
          <span className="mono text-[10.5px] text-[var(--dim)]">最早 {reports[total - 1].date}</span>
          <span className="mono text-[10.5px] text-[var(--dim)]">共 {reports.reduce((sum, item) => sum + item.itemCount, 0)} 条资讯</span>
        </div>
      </PageHeader>

      <section className="shell">
        {[...groups.entries()].map(([month, items]) => (
          <div key={month} className="mb-12">
            <div className="mb-3 flex items-baseline justify-between border-b border-[var(--line-2)] pb-3">
              <h2 className="text-[17px] font-semibold tracking-[-0.02em]">{formatMonthCN(month)}</h2>
              <span className="mono text-[10px] text-[var(--dim)]">{items.length} 期</span>
            </div>

            {items.map((report) => {
              const index = reports.findIndex((item) => item.date === report.date);
              const issue = issueNumber(total - index);
              return (
                <Link
                  key={report.date}
                  href={`/archive/${report.date}`}
                  className="group grid grid-cols-[64px_minmax(0,1fr)_20px] items-center gap-4 border-b border-[var(--line)] py-5 transition-colors hover:bg-white/[0.015] sm:grid-cols-[92px_minmax(0,1fr)_24px] sm:gap-6"
                >
                  <div>
                    <p className="mono text-[19px] tracking-[-0.03em] text-[var(--text)] sm:text-[23px]">
                      {formatShort(report.date)}
                    </p>
                    <p className="mono mt-1 text-[8.5px] tracking-[0.12em] text-[var(--dim)]">ISSUE {issue}</p>
                  </div>

                  <div className="min-w-0">
                    <h3 className="truncate text-[14.5px] font-medium transition-colors group-hover:text-[var(--acid)] sm:text-[15.5px]">
                      {report.headline}
                    </h3>
                    <p className="mono mt-1.5 text-[9.5px] text-[var(--dim)]">
                      {report.itemCount} 条 · {report.generatedBy === "llm" ? "LLM 编辑" : "自动摘录"} ·{" "}
                      {formatDateTime(report.generatedAt)}
                    </p>
                  </div>

                  <span className="mono text-[12px] text-[var(--dim)] transition-colors group-hover:text-[var(--acid)]">→</span>
                </Link>
              );
            })}
          </div>
        ))}
      </section>
    </div>
  );
}
