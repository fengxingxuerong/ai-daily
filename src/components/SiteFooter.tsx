import Link from "next/link";
import { formatDateTime } from "@/lib/format";

export function SiteFooter({ lastUpdated }: { lastUpdated: string | null }) {
  return (
    <footer className="site-footer mt-24">
      <div className="shell py-14">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1.1fr]">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="logo-mark">AI</span>
              <span className="text-[13px] font-semibold">AI 日报</span>
            </div>
            <p className="mt-4 max-w-[280px] text-xs leading-6 text-[var(--muted)]">
              每天自动抓取、筛选、改写 AI 资讯，并持续维护一份克制的大模型能力榜单。没有人工排班，只有一条流水线。
            </p>
          </div>

          <div>
            <p className="kicker">导航</p>
            <div className="mt-3 flex flex-col gap-2.5">
              <Link href="/" className="footer-link">今日日报</Link>
              <Link href="/models" className="footer-link">模型能力矩阵</Link>
              <Link href="/leaderboard" className="footer-link">智能榜单</Link>
              <Link href="/archive" className="footer-link">历史归档</Link>
            </div>
          </div>

          <div>
            <p className="kicker">数据源</p>
            <div className="mt-3 flex flex-col gap-2.5 text-xs text-[var(--muted)]">
              <span>B 站热榜 · 微博热搜</span>
              <span>Hacker News · arXiv</span>
              <span>GitHub 新项目</span>
              <span>量子位 / 机器之心 / 36 氪</span>
              <span>OpenAI / DeepMind / TechCrunch</span>
            </div>
          </div>

          <div>
            <p className="kicker">运行状态</p>
            <div className="mt-3 space-y-2.5 text-xs leading-5 text-[var(--muted)]">
              <p>每日 07:00（北京时间）自动更新，模型榜每周校准一次。</p>
              <p className="mono text-[10px] text-[var(--dim)]">
                最近运行：{lastUpdated ? formatDateTime(lastUpdated) : "等待首期"}
              </p>
              <p className="text-[10px] leading-5 text-[var(--dim)]">
                分数为编辑基线，不是官方 benchmark。资讯版权归原作者，点击标题跳转原文。
              </p>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col justify-between gap-3 border-t border-[var(--line)] pt-6 sm:flex-row">
          <p className="mono text-[10px] tracking-[0.08em] text-[var(--dim)]">
            © 2026 AI DAILY · AUTOMATED BY LLM
          </p>
          <p className="mono text-[10px] tracking-[0.08em] text-[var(--dim)]">
            BUILT WITH NEXT.JS · DEPLOYED ON VERCEL
          </p>
        </div>
      </div>
    </footer>
  );
}
