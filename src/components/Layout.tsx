import type { ReactNode } from "react";

export function PageHeader({
  kicker,
  title,
  description,
  children,
}: {
  kicker: string;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section className="shell relative pb-10 pt-14 sm:pt-20">
      <p className="kicker rise">{kicker}</p>
      <h1 className="display rise rise-1 mt-4 max-w-[900px] text-[clamp(38px,6vw,68px)]">{title}</h1>
      {description ? <p className="hero-overview rise rise-2">{description}</p> : null}
      {children ? <div className="rise rise-3">{children}</div> : null}
    </section>
  );
}

export function SectionTitle({
  index,
  title,
  desc,
  right,
}: {
  index?: string;
  title: string;
  desc?: string;
  right?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <div className="flex items-center gap-3">
          {index ? <span className="mono text-[11px] text-[var(--acid)]">{index}</span> : null}
          <h2 className="text-[22px] font-semibold tracking-[-0.03em]">{title}</h2>
        </div>
        {desc ? <p className="mt-2 text-[12.5px] text-[var(--muted)]">{desc}</p> : null}
      </div>
      {right}
    </div>
  );
}

export function EmptyState({ title, desc }: { title: string; desc: string }) {
  return (
    <div className="shell py-24">
      <div className="card mx-auto max-w-xl p-10 text-center">
        <p className="mono text-[11px] tracking-[0.18em] text-[var(--acid)]">NO DATA YET</p>
        <h2 className="mt-4 text-2xl font-semibold tracking-tight">{title}</h2>
        <p className="mt-3 text-sm leading-7 text-[var(--muted)]">{desc}</p>
        <code className="mono mt-6 inline-block rounded-md border border-[var(--line)] bg-black/40 px-3 py-2 text-[11px] text-[var(--muted)]">
          npm run pipeline
        </code>
      </div>
    </div>
  );
}
