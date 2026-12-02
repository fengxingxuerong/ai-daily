"use client";

import { useState } from "react";

export function EditionOverview({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  return <div className="edition-overview-wrap" data-expanded={expanded}>
    <p id="edition-overview" className="edition-overview">{text}</p>
    <button type="button" className="text-control overview-toggle" aria-controls="edition-overview" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
      {expanded ? "收起概览" : "展开本期概览"}
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d={expanded ? "m6 15 6-6 6 6" : "m6 9 6 6 6-6"} /></svg>
    </button>
  </div>;
}
