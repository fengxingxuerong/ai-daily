"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV = [
  { href: "/", label: "今日日报" },
  { href: "/models", label: "模型矩阵" },
  { href: "/leaderboard", label: "基准榜单" },
  { href: "/archive", label: "归档" },
  { href: "/about", label: "关于" },
];

export function SiteHeader({ lastReportDate }: { lastReportDate: string | null }) {
  const pathname = usePathname();
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <header className="site-header">
      <div className="shell flex h-[60px] items-center justify-between gap-6">
        <Link href="/" className="flex shrink-0 items-center gap-2.5">
          <span className="logo-mark">AI</span>
          <span className="hidden flex-col leading-none sm:flex">
            <span className="text-[13px] font-semibold tracking-tight">AI 日报</span>
            <span className="mono mt-1 text-[8px] tracking-[0.18em] text-[var(--dim)]">DAILY INTELLIGENCE</span>
          </span>
        </Link>

        <nav className="no-scrollbar -mx-1 flex items-center gap-5 overflow-x-auto px-1 sm:gap-7" aria-label="主导航">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="nav-link"
              data-active={isActive(item.href)}
              aria-current={isActive(item.href) ? "page" : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden shrink-0 items-center gap-2.5 md:flex">
          <span className="live-dot" />
          <span className="mono text-[10px] tracking-[0.08em] text-[var(--dim)]">
            {lastReportDate ? `编辑部 ${lastReportDate.replaceAll("-", ".")}` : "等待首期"}
          </span>
        </div>
      </div>
    </header>
  );
}
