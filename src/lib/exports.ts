import type { LibraryItem, Report, ReportItem } from "./types";

export function escapeXml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[char]!);
}

function markdown(value: string) {
  return value.replace(/[\r\n]+/g, " ").replace(/([\\`*_[\]<>#])/g, "\\$1");
}

function annotatedSummary(item: ReportItem) {
  return `${item.unverified ? "待核实：" : ""}${item.summary}${item.correction ? `\n更正（${item.correction.correctedAt.slice(0, 10)}）：${item.correction.note}` : ""}`;
}

export function itemsMarkdown(items: (ReportItem | LibraryItem)[], title = "AI 日报 · 阅读清单") {
  return [`# ${markdown(title)}`, "", "仅包含公开摘要，版权归原作者；完整内容请阅读原文。", "", ...items.flatMap((item) => [
    `## ${markdown(item.title)}`, "", markdown(item.summary), "",
    `来源：${markdown(item.sourceName)} · ${markdown(item.category)}${"date" in item ? ` · ${item.date}` : ""} · 影响度 ${item.importance}`,
    ...(item.unverified ? ["", "核实状态：待核实，请核对原文与其他来源。"] : []),
    ...(item.editorNote ? ["", `编辑判断：${markdown(item.editorNote)}`] : []),
    ...(item.correction ? ["", `更正（${item.correction.correctedAt.slice(0, 10)}）：${markdown(item.correction.note)}`] : []),
    "", `原文：${item.url.replace(/[\r\n]/g, "")}`, "", "---", "",
  ])].join("\n");
}

export function reportMarkdown(report: Report) {
  return itemsMarkdown(report.items, `${report.date} · ${report.headline}`).replace("\n\n仅包含", `\n\n${markdown(report.overview)}\n\n生成于 ${report.generatedAt} · ${report.generatedBy === "llm" ? "模型编辑" : "自动摘录"}\n\n仅包含`);
}

export function buildItemRss(items: LibraryItem[], baseUrl: string, selfUrl: string) {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>AI 日报 · 资讯订阅</title><link>${escapeXml(baseUrl)}</link><description>按条件订阅公开 AI 资讯摘要，完整内容请阅读原文。</description><language>zh-CN</language>
<atom:link href="${escapeXml(selfUrl)}" rel="self" type="application/rss+xml"/>
${items.map((item) => `<item><title>${escapeXml(item.title)}</title><link>${escapeXml(item.url)}</link><guid isPermaLink="false">${escapeXml(`${baseUrl}/archive/${item.date}#${item.id}`)}</guid><description>${escapeXml(annotatedSummary(item))}</description><category>${escapeXml(item.category)}</category><source url="${escapeXml(`${baseUrl}/feed.xml`)}">${escapeXml(item.sourceName)}</source><pubDate>${new Date(item.publishedAt || `${item.date}T00:00:00+08:00`).toUTCString()}</pubDate></item>`).join("\n")}
</channel></rss>`;
}

export function buildJsonFeed(items: LibraryItem[], baseUrl: string, selfUrl: string) {
  return {
    version: "https://jsonfeed.org/version/1.1", title: "AI 日报 · 资讯订阅", home_page_url: baseUrl, feed_url: selfUrl, language: "zh-CN",
    description: "公开资讯摘要；完整内容请阅读原文。",
    items: items.map((item) => ({
      id: `${baseUrl}/archive/${item.date}#${item.id}`, url: item.url, title: item.title,
      content_text: annotatedSummary(item),
      ...(item.correction ? { date_modified: item.correction.correctedAt } : {}),
      date_published: item.publishedAt || new Date(`${item.date}T00:00:00+08:00`).toISOString(),
      tags: [item.category, ...item.tags], authors: [{ name: item.sourceName }],
    })),
  };
}

export function buildOpml(categories: string[], baseUrl: string) {
  const outline = (title: string, url: string) => `<outline text="${escapeXml(title)}" title="${escapeXml(title)}" type="rss" xmlUrl="${escapeXml(baseUrl + url)}" htmlUrl="${escapeXml(baseUrl)}"/>`;
  return `<?xml version="1.0" encoding="UTF-8"?>\n<opml version="2.0"><head><title>AI 日报订阅目录</title></head><body>${outline("AI 日报 · 每期摘要", "/feed.xml")}${outline("AI 日报 · 全部资讯", "/feeds/items.xml")}${categories.map((category) => outline(`AI 日报 · ${category}`, `/feeds/items.xml?category=${encodeURIComponent(category)}`)).join("")}</body></opml>`;
}
