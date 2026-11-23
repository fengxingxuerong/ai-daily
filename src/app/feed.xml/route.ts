import { getReports, getReport } from "@/lib/data";
import { SITE_DESCRIPTION, SITE_NAME, absoluteUrl } from "@/lib/site";

/**
 * RSS 2.0 订阅源。
 * 每期日报一条 item：标题用当日 headline，正文用 overview，链接到固定日期页。
 * 数据在构建时读取，随每日部署一起更新，因此强制静态输出。
 */
export const dynamic = "force-static";
export const revalidate = false;

function escapeXml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function cdata(value: string) {
  return `<![CDATA[${value.replace(/]]>/g, "]]]]><![CDATA[>")}]]>`;
}

function rfc822(iso: string) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? new Date().toUTCString() : date.toUTCString();
}

export function GET() {
  const metas = getReports().slice(0, 30);
  const latest = metas[0];

  const items = metas
    .map((meta) => {
      const report = getReport(meta.date);
      const link = absoluteUrl(`/archive/${meta.date}`);
      const summary = report?.overview ?? `${meta.itemCount} 条 AI 资讯。`;
      const categories = report
        ? [...new Set(report.items.map((item) => item.category))].map((name) => `      <category>${escapeXml(name)}</category>`).join("\n")
        : "";

      return [
        "    <item>",
        `      <title>${cdata(`${meta.date} · ${meta.headline}`)}</title>`,
        `      <link>${escapeXml(link)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(link)}</guid>`,
        `      <pubDate>${rfc822(meta.generatedAt)}</pubDate>`,
        `      <description>${cdata(summary)}</description>`,
        categories,
        "    </item>",
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(SITE_NAME)}</title>
    <link>${escapeXml(absoluteUrl("/"))}</link>
    <description>${escapeXml(SITE_DESCRIPTION)}</description>
    <language>zh-CN</language>
    <lastBuildDate>${rfc822(latest?.generatedAt ?? new Date().toISOString())}</lastBuildDate>
    <atom:link href="${escapeXml(absoluteUrl("/feed.xml"))}" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>
`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
