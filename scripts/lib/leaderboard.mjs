import { round } from "./utils.mjs";

export const BENCHMARK_KEYS = ["coding", "reasoning", "toolUse"];

export const DIMENSIONS = [
  { key: "overall", label: "综合", desc: "仅对三项基准全部覆盖的模型，按公开权重计算" },
  { key: "coding", label: "代码", desc: "FrontierCode-AA 2.0，Artificial Analysis 统一 Stirrup 框架独立评测", benchmark: "FrontierCode-AA 2.0", sourceUrl: "https://artificialanalysis.ai/evaluations/frontiercode-2-0" },
  { key: "reasoning", label: "推理", desc: "HLE-Diamond，1,000 题独立评测，不使用工具", benchmark: "HLE-Diamond", sourceUrl: "https://artificialanalysis.ai/methodology/intelligence-benchmarking" },
  { key: "toolUse", label: "工具调用", desc: "AutomationBench-AA，v1.0.6 私有 657 任务独立评测", benchmark: "AutomationBench-AA", sourceUrl: "https://artificialanalysis.ai/evaluations/automationbench-aa" },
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
  return `当前 ${models.length} 款旗舰均采用同一套 Artificial Analysis 独立评测，三项基准全部齐全。`;
}
