"use client";

import { useState } from "react";
import { useLibrary } from "./NewsLibrary";

export function IssueActions({ date, ids, minutes }: { date: string; ids: string[]; minutes: number }) {
  const { isRead } = useLibrary();
  const [notice, setNotice] = useState("");
  const count = ids.filter((id) => isRead(`${date}:${id}`)).length;
  return <div className="issue-actions">
    <div className="issue-reading"><span>摘要约 {minutes} 分钟</span><span className="mono">{count} / {ids.length} 已读</span></div>
    <progress value={count} max={Math.max(1, ids.length)} aria-label="本期阅读进度" />
    <a href="#news-feed" className="edition-read-link">{count ? "继续阅读" : "开始阅读"}<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M5 12h14m-5-5 5 5-5 5" /></svg></a>
    <div className="issue-secondary-actions">
      <a href={`/api/v1/daily/${date}.md`}>下载本期</a>
      <button type="button" onClick={async () => {
        try { await navigator.clipboard.writeText(`${window.location.origin}/archive/${date}`); setNotice("本期链接已复制"); }
        catch { setNotice("复制未成功，请使用本期固定链接"); }
      }}>复制链接</button>
    </div>
    <span className="action-notice" role="status">{notice}</span>
  </div>;
}
