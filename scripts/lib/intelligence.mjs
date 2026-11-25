import { hashId } from "./utils.mjs";
import { sameEvent } from "./editorial.mjs";

const IMPACT_BY_CATEGORY = {
  模型发布: ["能力与基准变化", "开放方式与生态"],
  产品应用: ["使用流程", "商业化与合规"],
  开源项目: ["采用成本与迁移", "维护活跃度与社区"],
  研究论文: ["方法复现", "独立验证"],
  行业动态: ["市场与供应链", "竞争格局"],
  教程观点: ["实践方法", "适用边界"],
  硬件算力: ["供给与成本", "性能与能效"],
  智能体: ["开发与协作流程", "权限、可靠性与成本"],
  免费资源: ["使用额度", "服务稳定性"],
};

const NEXT_SIGNAL_BY_CATEGORY = {
  模型发布: ["官方基准与模型卡", "价格、上下文与开放时间"],
  产品应用: ["真实用户反馈", "定价、权限与合规说明"],
  开源项目: ["Release 与提交活跃度", "真实采用案例"],
  研究论文: ["代码与数据公开", "独立复现结果"],
  行业动态: ["官方或当事人回应", "后续财务与业务数据"],
  教程观点: ["可复现步骤", "不同场景下的反例"],
  硬件算力: ["实测吞吐与能效", "供货与交付周期"],
  智能体: ["真实任务成功率", "权限边界与人工接管机制"],
  免费资源: ["额度与限流规则", "服务持续时长"],
};

function eventImpact(categories) {
  const values = [...categories].flatMap((category) => IMPACT_BY_CATEGORY[category] || ["行业影响仍待观察"]);
  return [...new Set(values)].slice(0, 3);
}

function eventNextSignal(categories) {
  const values = [...categories].flatMap((category) => NEXT_SIGNAL_BY_CATEGORY[category] || ["等待更多可核实证据"]);
  return [...new Set(values)].slice(0, 3);
}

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
      event.categories.add(entry.category);
      event.unverified = event.unverified || Boolean(entry.unverified);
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
      categories: new Set([entry.category]),
      unverified: Boolean(entry.unverified),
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
        evidence: event.items.map((item) => ({ title: item.title, url: item.url, sourceName: item.sourceName, date: item.date })),
        context: { firstSeenAt: event.firstSeenAt, lastSeenAt: event.lastSeenAt, sourceCount: event.sourceNames.size, updateCount: event.items.length },
        impact: eventImpact(event.categories),
        judgment: event.unverified
          ? { level: "unverified", text: "含未核实社交信号，结论需等待官方或媒体佐证。" }
          : event.sourceNames.size >= 2
            ? { level: "multi-source", text: "多来源共同指向同一事件，细节仍以原始证据为准。" }
            : { level: "single-source", text: "单一来源观察，暂不作为已证实行业结论。" },
        nextSignal: eventNextSignal(event.categories),
        items: event.items.sort((a, b) => a.date.localeCompare(b.date)),
      }))
      .sort((a, b) => b.heat - a.heat || b.lastSeenAt.localeCompare(a.lastSeenAt))
      .slice(0, 40),
  };
}
