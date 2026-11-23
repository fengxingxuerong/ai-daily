import Link from "next/link";

export default function NotFound() {
  return (
    <div className="shell flex min-h-[60vh] flex-col items-center justify-center py-24 text-center">
      <p className="mono text-[11px] tracking-[0.2em] text-[var(--acid)]">404 · NOT FOUND</p>
      <h1 className="display mt-5 text-[clamp(40px,7vw,76px)]">这一页不存在。</h1>
      <p className="mt-4 max-w-md text-sm leading-7 text-[var(--muted)]">
        可能是日期写错了，或者这一期还没有生成。回到首页，或去归档里找找。
      </p>
      <div className="mt-8 flex gap-3">
        <Link href="/" className="rounded-full bg-[var(--acid)] px-5 py-2.5 text-[12px] font-semibold text-[#080809]">
          回到今日日报
        </Link>
        <Link href="/archive" className="rounded-full border border-[var(--line-2)] px-5 py-2.5 text-[12px] text-[var(--muted)]">
          浏览归档
        </Link>
      </div>
    </div>
  );
}
