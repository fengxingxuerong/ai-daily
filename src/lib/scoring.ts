import type { Dimension, DimensionKey, LeaderboardRow, ModelEntry, ModelScores, ScoreKey } from "./types";

export const SCORE_KEYS: ScoreKey[] = [
  "frontend",
  "backend",
  "coding",
  "reasoning",
  "longContext",
  "chinese",
  "toolUse",
  "value",
];

export const SCORE_LABELS: Record<ScoreKey, string> = {
  frontend: "前端",
  backend: "后端",
  coding: "代码",
  reasoning: "推理",
  longContext: "长文",
  chinese: "中文",
  toolUse: "工具",
  value: "性价比",
};

export const DIMENSIONS: Dimension[] = [
  { key: "overall", label: "综合", desc: "八个维度按权重加权的综合得分" },
  { key: "frontend", label: "前端", desc: "页面还原、组件拆分、交互与样式细节" },
  { key: "backend", label: "后端", desc: "接口设计、数据库、并发与故障排查" },
  { key: "coding", label: "代码", desc: "复杂仓库理解、重构与测试通过率" },
  { key: "reasoning", label: "推理", desc: "数学、逻辑与多步规划" },
  { key: "longContext", label: "长上下文", desc: "长文档检索与跨章节一致性" },
  { key: "chinese", label: "中文", desc: "中文理解、写作与本土知识" },
  { key: "toolUse", label: "工具调用", desc: "Agent 编排与函数调用可靠性" },
  { key: "value", label: "性价比", desc: "能力与价格之比，兼顾免费额度" },
];

export function round(value: number, digits = 1) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function computeOverall(scores: ModelScores, weights: Record<ScoreKey, number>) {
  let total = 0;
  for (const key of SCORE_KEYS) total += (scores[key] || 0) * (weights[key] || 0);
  return round(total, 1);
}

export function withOverall(models: ModelEntry[], weights: Record<ScoreKey, number>): ModelEntry[] {
  return models
    .map((model) => ({ ...model, overall: computeOverall(model.scores, weights) }))
    .sort((a, b) => b.overall - a.overall);
}

export function buildBoard(models: ModelEntry[], key: DimensionKey): LeaderboardRow[] {
  const sorted = [...models].sort((a, b) => {
    if (key === "overall") return b.overall - a.overall || a.name.localeCompare(b.name);
    return (b.scores[key] || 0) - (a.scores[key] || 0) || b.overall - a.overall;
  });
  return sorted.map((model, index) => ({
    rank: index + 1,
    id: model.id,
    name: model.name,
    vendor: model.vendor,
    openSource: Boolean(model.openSource),
    score: key === "overall" ? model.overall : Math.round(model.scores[key] || 0),
    trend: key === "overall" ? round(model.trend || 0, 1) : 0,
  }));
}

export function buildBoards(models: ModelEntry[]): Record<DimensionKey, LeaderboardRow[]> {
  return Object.fromEntries(DIMENSIONS.map((dimension) => [dimension.key, buildBoard(models, dimension.key)])) as Record<
    DimensionKey,
    LeaderboardRow[]
  >;
}
