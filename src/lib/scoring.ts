import type { BenchmarkKey, Dimension, DimensionKey, LeaderboardRow, ModelEntry } from "./types";

export const BENCHMARK_KEYS: BenchmarkKey[] = ["coding", "reasoning", "toolUse"];

export const BENCHMARK_LABELS: Record<BenchmarkKey, string> = {
  coding: "代码",
  reasoning: "推理",
  toolUse: "工具调用",
};

export const DIMENSIONS: Dimension[] = [
  { key: "overall", label: "综合", desc: "仅对三项基准全部覆盖的模型，按公开权重计算" },
  {
    key: "coding",
    label: "代码",
    desc: "SWE-bench Verified 官方榜单，统一 mini-SWE-agent 口径",
    benchmark: "SWE-bench Verified",
    sourceUrl: "https://www.swebench.com/",
  },
  {
    key: "reasoning",
    label: "推理",
    desc: "GPQA Diamond，采用模型厂商官方公布成绩",
    benchmark: "GPQA Diamond",
  },
  {
    key: "toolUse",
    label: "工具调用",
    desc: "Berkeley Function Calling Leaderboard V4 官方结果",
    benchmark: "BFCL V4",
    sourceUrl: "https://gorilla.cs.berkeley.edu/leaderboard.html",
  },
];

export function round(value: number, digits = 1) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function benchmarkCoverage(model: Pick<ModelEntry, "benchmarks">) {
  return BENCHMARK_KEYS.filter((key) => model.benchmarks[key]).length / BENCHMARK_KEYS.length;
}

export function computeOverall(model: Pick<ModelEntry, "benchmarks">, weights: Record<BenchmarkKey, number>, minCoverage: number) {
  if (benchmarkCoverage(model) + 1e-9 < minCoverage) return null;
  let total = 0;
  for (const key of BENCHMARK_KEYS) {
    const metric = model.benchmarks[key];
    if (!metric) return null;
    total += metric.score * (weights[key] || 0);
  }
  return round(total, 1);
}

export function withBenchmarks<T extends Pick<ModelEntry, "benchmarks"> & { name: string }>(models: T[], weights: Record<BenchmarkKey, number>, minCoverage: number) {
  return models
    .map((model) => ({
      ...model,
      benchmarks: { ...model.benchmarks },
      coverage: benchmarkCoverage(model),
      overall: computeOverall(model, weights, minCoverage),
    }))
    .sort((a, b) => (b.overall ?? -1) - (a.overall ?? -1) || a.name.localeCompare(b.name));
}

export function buildBoard(models: ModelEntry[], key: DimensionKey): LeaderboardRow[] {
  const sorted = models
    .filter((model) => (key === "overall" ? model.overall !== null : Boolean(model.benchmarks[key])))
    .sort((a, b) => {
      const aScore = key === "overall" ? (a.overall ?? -1) : a.benchmarks[key]?.score ?? -1;
      const bScore = key === "overall" ? (b.overall ?? -1) : b.benchmarks[key]?.score ?? -1;
      return bScore - aScore || a.name.localeCompare(b.name);
    });

  return sorted.map((model, index) => ({
    rank: index + 1,
    id: model.id,
    name: model.name,
    vendor: model.vendor,
    openSource: model.openSource,
    score: key === "overall" ? (model.overall as number) : (model.benchmarks[key]?.score as number),
    coverage: model.coverage,
  }));
}

export function buildBoards(models: ModelEntry[]) {
  return Object.fromEntries(DIMENSIONS.map((dimension) => [dimension.key, buildBoard(models, dimension.key)])) as Record<
    DimensionKey,
    LeaderboardRow[]
  >;
}
