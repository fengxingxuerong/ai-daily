import { hashId } from "./utils.mjs";
import { sameEvent } from "./editorial.mjs";

function dateValue(value) {
  return Date.parse(`${value}T00:00:00.000Z`);
}

export function weekStart(date) {
  const value = new Date(dateValue(date));
  const offset = (value.getUTCDay() + 6) % 7;
  value.setUTCDate(value.getUTCDate() - offset);
  return value.toISOString().slice(0, 10);
}

function addDays(date, days) {
  const value = new Date(dateValue(date));
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

function countValues(items, pick) {
  const counts = new Map();
  for (const item of items) {
    for (const value of pick(item)) counts.set(value, (counts.get(value) || 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "zh-CN"));
}

function publicItem(item, date) {
  return {
    date,
    id: item.id,
    key: `${date}:${item.id}`,
    title: item.title,
    summary: item.summary,
    source: item.source,
    sourceName: item.sourceName,
    url: item.url,
    publishedAt: item.publishedAt,
    category: item.category,
    tags: item.tags || [],
    importance: item.importance,
    editorNote: item.editorNote || "",
    alsoReportedBy: item.alsoReportedBy || [],
    unverified: Boolean(item.unverified),
    correction: item.correction || null,
  };
}

export function buildInsights(reports, generatedAt = new Date().toISOString()) {
  const ordered = [...reports].sort((a, b) => a.date.localeCompare(b.date));
  const entries = ordered.flatMap((report) => report.items.map((item) => ({ ...publicItem(item, report.date), report })));
  if (!entries.length) return { generatedAt, weekly: [], trends: [], events: [] };

  const weeklyGroups = new Map();
  for (const entry of entries) {
    const start = weekStart(entry.date);
    if (!weeklyGroups.has(start)) weeklyGroups.set(start, []);
    weeklyGroups.get(start).push(entry);
  }
  const weekly = [...weeklyGroups.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .slice(0, 8)
    .map(([start, items]) => {
      const uniqueItems = [...new Map(items.map((item) => [item.url, item])).values()];
      const categories = countValues(uniqueItems, (item) => [item.category]);
      const topItems = [...uniqueItems].sort((a, b) => b.importance - a.importance).slice(0, 8);
      return {
        weekStart: start,
        weekEnd: addDays(start, 6),
        headline: topItems[0]?.title || "本周 AI 速览",
        overview: `本周收录 ${uniqueItems.length} 条去重资讯，主要集中在${categories[0]?.[0] || "AI 行业"}；以下按影响度选出最值得回看的条目。`,
        itemCount: uniqueItems.length,
        categories: Object.fromEntries(categories),
        topItems: topItems.map((item) => publicItem(item, item.date)),
      };
    });

  const latestDate = ordered.at(-1).date;
  const currentStart = addDays(latestDate, -6);
  const previousStart = addDays(latestDate, -13);
  const currentTags = countValues(entries.filter((item) => item.date >= currentStart), (item) => item.tags);
  const previousTags = new Map(countValues(entries.filter((item) => item.date >= previousStart && item.date < currentStart), (item) => item.tags));
  const trends = currentTags
    .map(([topic, count]) => {
      const previousCount = previousTags.get(topic) || 0;
      return { topic, count, previousCount, change: count - previousCount, score: count * 2 + Math.max(0, count - previousCount) };
    })
    .sort((a, b) => b.score - a.score || b.count - a.count)
    .slice(0, 16);

  const events = [];
  for (const entry of entries) {
    const event = events.find((candidate) => sameEvent(candidate, entry));
    const sourceNames = new Set([entry.sourceName, ...(entry.alsoReportedBy || [])]);
    if (event) {
      event.items.push(publicItem(entry, entry.date));
      event.lastSeenAt = entry.publishedAt || `${entry.date}T23:59:59+08:00`;
      for (const name of sourceNames) event.sourceNames.add(name);
      event.heat += entry.importance + 3;
      continue;
    }
    events.push({
      id: hashId(entry.url),
      title: entry.title,
      summary: entry.summary,
      firstSeenAt: entry.publishedAt || `${entry.date}T00:00:00+08:00`,
      lastSeenAt: entry.publishedAt || `${entry.date}T23:59:59+08:00`,
      items: [publicItem(entry, entry.date)],
      sourceNames,
      heat: entry.importance,
    });
  }

  return {
    generatedAt,
    weekly,
    trends,
    events: events
      .map((event) => ({
        id: event.id,
        title: event.title,
        summary: event.summary,
        firstSeenAt: event.firstSeenAt,
        lastSeenAt: event.lastSeenAt,
        sourceCount: event.sourceNames.size,
        sources: [...event.sourceNames],
        heat: event.heat,
        items: event.items.sort((a, b) => a.date.localeCompare(b.date)),
      }))
      .sort((a, b) => b.heat - a.heat || b.lastSeenAt.localeCompare(a.lastSeenAt))
      .slice(0, 40),
  };
}
