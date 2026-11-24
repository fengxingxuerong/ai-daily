import { getLatestReport, getLeaderboard, getMeta, getModels, getReports } from "./data";
import { BENCHMARK_KEYS, BENCHMARK_LABELS } from "./scoring";
import type { ReportItem } from "./types";

/**
 * 站内助手的上下文：把站点现有数据压成一段紧凑文本喂给模型。
 * 只读 data/，不联网，单次约 1.5k tokens，够回答「今天看什么」「榜单为什么这样」。
 */

const MAX_ITEMS = 24;
const SUMMARY_CHARS = 96;

function clip(text: string, max: number) {
  const value = text.replace(/\s+/g, " ").trim();
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

function itemLine(item: ReportItem, index: number) {
  const flags = [item.unverified ? "待核实" : null, item.alsoReportedBy?.length ? `另 ${item.alsoReportedBy.length} 家报道` : null]
    .filter(Boolean)
    .join("·");
  return [
    `${index + 1}. [${item.category}] ${item.title}（${item.sourceName}，影响 ${item.importance}${flags ? `，${flags}` : ""}）`,
    `   ${clip(item.summary, SUMMARY_CHARS)}`,
  ].join("\n");
}

export function buildSiteContext() {
  const report = getLatestReport();
  const reports = getReports();
  const models = getModels();
  const leaderboard = getLeaderboard();
  const meta = getMeta();

  if (!report) {
    return "站点刚上线，还没有生成任何一期日报。请告诉读者先运行一次抓取流水线。";
  }

  const lines: string[] = [];
  const issue = String(reports.length).padStart(3, "0");

  lines.push("## 站点");
  lines.push(
    `AI 日报：每天北京时间 07:00 自动抓取 B 站、微博、Hacker News、arXiv、GitHub 与 AI 媒体，由 LLM 筛选改写，并维护一份大模型能力榜。`,
  );
  lines.push(
    `已发布 ${reports.length} 期。最新一期 ${report.date}（第 ${issue} 期），生成于 ${report.generatedAt}，主编 ${report.model}，模式 ${
      report.generatedBy === "llm" ? "LLM 编辑" : "自动摘录"
    }。`,
  );
  lines.push(
    `本期共 ${report.items.length} 条，覆盖 ${Object.keys(report.stats.sources).length} 个来源，从 ${report.stats.fetched} 条候选中选出。`,
  );
  if (meta.lastRunAt) lines.push(`最近一次流水线运行：${meta.lastRunAt}。`);

  lines.push("\n## 本期头条");
  lines.push(report.headline);
  lines.push(clip(report.overview, 320));

  lines.push(`\n## 本期条目（按影响度降序，共 ${report.items.length} 条，这里列出前 ${Math.min(report.items.length, MAX_ITEMS)} 条）`);
  for (const [index, item] of report.items.slice(0, MAX_ITEMS).entries()) {
    lines.push(itemLine(item, index));
  }

  const remaining = report.items.length - Math.min(report.items.length, MAX_ITEMS);
  if (remaining > 0) lines.push(`（另有 ${remaining} 条未列出）`);

  const categories = new Map<string, number>();
  for (const item of report.items) categories.set(item.category, (categories.get(item.category) ?? 0) + 1);
  lines.push("\n## 本期分类分布");
  lines.push([...categories.entries()].map(([name, count]) => `${name} ${count}`).join(" · "));

  if (models.length) {
    const top = models.filter((model) => model.overall !== null).slice(0, 5);
    lines.push("\n## 模型榜");
    lines.push(
      `共 ${models.length} 个模型，代码、推理、工具调用三项基准加权；分数来自公开来源，不是 LLM 编辑评分，缺失基准不补分。`,
    );
    lines.push(
      `综合前五：${top.map((model) => `${model.name} ${model.overall}（覆盖 ${Math.round(model.coverage * 100)}%）`).join("、")}。`,
    );
    const best: string[] = [];
    for (const key of BENCHMARK_KEYS) {
      const winner = [...models].filter((model) => model.benchmarks[key]).sort((a, b) => (b.benchmarks[key]?.score ?? 0) - (a.benchmarks[key]?.score ?? 0))[0];
      if (winner) best.push(`${BENCHMARK_LABELS[key]} ${winner.name} ${winner.benchmarks[key]!.score}`);
    }
    lines.push(`各维度第一：${best.join("、")}。`);
    lines.push(`数据截至：${leaderboard.modelsUpdatedAt || "未知"}。说明：${clip(leaderboard.insight, 160)}`);
  }

  if (reports.length > 1) {
    lines.push("\n## 往期（最近 6 期）");
    for (const entry of reports.slice(0, 6)) {
      lines.push(`${entry.date} · ${entry.headline} · ${entry.itemCount} 条`);
    }
  }

  return lines.join("\n");
}

export const ASSISTANT_SYSTEM_PROMPT = `你是「AI 日报」网站内的助手，读者正在浏览这个站点，会问你今天有什么值得看、榜单为什么这样排、站点怎么运转。

规则：
1. 只依据下面提供的站点数据回答。数据里没有的内容（某模型的具体 benchmark、今天未收录的新闻、实时价格），直接说「本站今天没有收录这条」，不要凭记忆补充。
2. 用简体中文，2-4 句讲清楚，必要时用短列表。不要复述整份日报。
3. 引用条目时带来源和影响度，例如「Claude Ship（TechCrunch AI，85）」。
4. 标了「待核实」的条目，回答时必须提示「仅社交平台来源，未获官方证实」。
5. 不要编造链接或数字。读者想看原文，就告诉他条目名称和来源，让他在页面上点。
6. 提到榜单分数时，说明它来自 SWE-bench、GPQA 或 BFCL 的公开结果；GPQA 是厂商自报，缺失基准不补分，LLM 不参与调分。
7. 与站点数据无关的问题（写代码、闲聊、预测股价），一句话说明你只负责解释本站内容。`;

/** 模型是否就绪。缺任一项都返回缺失的变量名，交给接口层决定怎么报错。 */
export function assistantConfig() {
  const base = (process.env.LLM_BASE_URL || "").replace(/\/+$/, "");
  const key = process.env.LLM_API_KEY || "";
  const model = process.env.LLM_MODEL || "bailu-2.8";
  const missing = [!base ? "LLM_BASE_URL" : null, !key ? "LLM_API_KEY" : null].filter((value): value is string => Boolean(value));
  return { ready: missing.length === 0, base, key, model, missing };
}

