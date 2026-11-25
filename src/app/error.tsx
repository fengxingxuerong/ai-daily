"use client";

import Link from "next/link";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="shell flex min-h-[60vh] flex-col items-center justify-center py-24 text-center">
      <p className="mono text-[11px] tracking-[0.2em] text-[var(--acid)]">PAGE ERROR</p>
      <h1 className="display mt-5 text-[clamp(36px,6vw,68px)]">这一页暂时没能加载。</h1>
      <p className="mt-4 max-w-md text-sm leading-7 text-[var(--muted)]">
        刚刚的请求没有完成。可以重试这一页，已生成的日报内容不会因此丢失。
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <button type="button" onClick={reset} className="rounded-full bg-[var(--acid)] px-5 py-2.5 text-[12px] font-semibold text-[#080809]">
          重试这一页
        </button>
        <Link href="/" className="rounded-full border border-[var(--line-2)] px-5 py-2.5 text-[12px] text-[var(--muted)]">
          回到今日日报
        </Link>
      </div>
    </div>
  );
}
