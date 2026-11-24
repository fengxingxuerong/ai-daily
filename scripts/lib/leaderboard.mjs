import { round } from "./utils.mjs";

export const BENCHMARK_KEYS = ["coding", "reasoning", "toolUse"];

export const DIMENSIONS = [
  { key: "overall", label: "综合", desc: "仅对三项基准全部覆盖的模型，按公开权重计算" },
  { key: "coding", label: "代码", desc: "SWE-bench Verified 官方榜单，统一 mini-SWE-agent 口径", benchmark: "SWE-bench Verified", sourceUrl: "https://www.swebench.com/" },
  { key: "reasoning", label: "推理", desc: "GPQA Diamond，采用模型厂商官方公布成绩", benchmark: "GPQA Diamond" },
  { key: "toolUse", label: "工具调用", desc: "Berkeley Function Calling Leaderboard V4 官方结果", benchmark: "BFCL V4", sourceUrl: "https://gorilla.cs.berkeley.edu/leaderboard.html" },
];

export function benchmarkCoverage(model) {
  return BENCHMARK_KEYS.filter((key) => model.benchmarks?.[key]).length / BENCHMARK_KEYS.length;
}

export function computeOverall(model, weights, minCoverage = 1) {
  if (benchmarkCoverage(model) + 1e-9 < minCoverage) return null;
  let total = 0;
  for (const key of BENCHMARK_KEYS) {
    const metric = model.benchmarks?.[key];
    if (!metric) return null;
    total += Number(metric.score) * (Number(weights[key]) || 0);
  }
  return round(total, 1);
}

export function withBenchmarks(models, weights, minCoverage = 1) {
  return models
    .map((model) => ({
      ...model,
      benchmarks: { ...model.benchmarks },
      coverage: benchmarkCoverage(model),
      overall: computeOverall(model, weights, minCoverage),
    }))
    .sort((a, b) => (b.overall ?? -1) - (a.overall ?? -1) || a.name.localeCompare(b.name));
}

export function buildBoard(models, key) {
  const sorted = models
    .filter((model) => (key === "overall" ? model.overall !== null : Boolean(model.benchmarks?.[key])))
    .sort((a, b) => {
      const aScore = key === "overall" ? (a.overall ?? -1) : (a.benchmarks?.[key]?.score ?? -1);
      const bScore = key === "overall" ? (b.overall ?? -1) : (b.benchmarks?.[key]?.score ?? -1);
      return bScore - aScore || a.name.localeCompare(b.name);
    });
  return sorted.map((model, index) => ({
    rank: index + 1,
    id: model.id,
    name: model.name,
    vendor: model.vendor,
    openSource: Boolean(model.openSource),
    score: key === "overall" ? model.overall : model.benchmarks[key].score,
    coverage: model.coverage,
  }));
}

export function buildBoards(models) {
  return Object.fromEntries(DIMENSIONS.map((dimension) => [dimension.key, buildBoard(models, dimension.key)]));
}

export function defaultInsight(models) {
  const complete = models.filter((model) => model.overall !== null);
  if (!complete.length) return "暂无可计算综合分的模型。";
  return `综合分仅覆盖 ${complete.length} 个模型；其余模型因缺少同口径基准不参与综合排名。`;
}
