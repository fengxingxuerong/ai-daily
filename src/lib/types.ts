export type Category =
  | "模型发布"
  | "产品应用"
  | "开源项目"
  | "研究论文"
  | "行业动态"
  | "教程观点"
  | "硬件算力"
  | "智能体"
  | "免费资源";

export type SourceKey = "bilibili" | "hackernews" | "arxiv" | "github" | "weibo" | "zhihu" | "x" | "rss";

export interface ReportItem {
  id: string;
  title: string;
  originalTitle?: string;
  summary: string;
  source: SourceKey;
  sourceName: string;
  url: string;
  publishedAt: string | null;
  tags: string[];
  category: Category;
  importance: number;
  heat?: number;
  editorNote?: string;
  thumbnail?: string | null;
  alsoReportedBy?: string[];
  unverified?: boolean;
  correction?: {
    note: string;
    correctedAt: string;
  };
}

export interface Report {
  date: string;
  generatedAt: string;
  generatedBy: "llm" | "fallback";
  model: string;
  headline: string;
  overview: string;
  topStoryIds: string[];
  items: ReportItem[];
  stats: {
    fetched: number;
    selected: number;
    sources: Record<string, number>;
  };
}

export interface LibraryItem extends ReportItem {
  date: string;
  key: string;
}

export interface SourceHealthEntry {
  id: string;
  name: string;
  active: boolean;
  status: "healthy" | "degraded" | "failed";
  lastAttemptAt: string;
  lastSuccessAt: string | null;
  lastError: string | null;
  consecutiveFailures: number;
  totalAttempts: number;
  totalSuccesses: number;
  successRate: number;
  fetched: number;
  relevantCount: number;
  aiRatio: number;
  durationMs: number;
}

export interface SourceHealth {
  updatedAt: string;
  sources: SourceHealthEntry[];
}

export interface InsightItem extends LibraryItem {}

export interface WeeklyInsight {
  weekStart: string;
  weekEnd: string;
  headline: string;
  overview: string;
  itemCount: number;
  categories: Record<string, number>;
  topItems: InsightItem[];
}

export interface TrendInsight {
  topic: string;
  count: number;
  previousCount: number;
  change: number;
  score: number;
}

export interface EventInsight {
  id: string;
  title: string;
  summary: string;
  firstSeenAt: string;
  lastSeenAt: string;
  sourceCount: number;
  sources: string[];
  heat: number;
  evidence: { title: string; url: string; sourceName: string; date: string }[];
  context: { firstSeenAt: string; lastSeenAt: string; sourceCount: number; updateCount: number };
  impact: string[];
  judgment: { level: "multi-source" | "single-source" | "unverified"; text: string };
  nextSignal: string[];
  items: InsightItem[];
}

export interface Insights {
  generatedAt: string;
  weekly: WeeklyInsight[];
  trends: TrendInsight[];
  events: EventInsight[];
}

export interface GithubTrendRepo {
  fullName: string;
  url: string;
  description: string;
  language: string | null;
  stars: number | null;
  starsToday: number | null;
  sourceName: string;
  createdAt: string | null;
  pushedAt: string | null;
  active: boolean;
  firstSeenAt: string;
  lastSeenAt: string;
  change24h: number | null;
  change7d: number | null;
  history: { at: string; stars: number }[];
}

export interface GithubTrends {
  generatedAt: string;
  repos: GithubTrendRepo[];
}

export interface ReportMeta {
  date: string;
  headline: string;
  itemCount: number;
  generatedAt: string;
  generatedBy: "llm" | "fallback";
}

export type BenchmarkKey = "coding" | "reasoning" | "toolUse";
export type DimensionKey = "overall" | BenchmarkKey;
export type BenchmarkSourceType = "independent-evaluation";

export interface BenchmarkMetric {
  score: number;
  raw: string;
  benchmark: string;
  version: string;
  mode: string;
  sourceType: BenchmarkSourceType;
  sourceUrl: string;
  sourceTitle: string;
  observedAt: string;
  retrievedAt: string;
}

export interface ModelEntry {
  id: string;
  name: string;
  vendor: string;
  country: string;
  releaseDate: string;
  contextWindow: number | null;
  price: { input: number; output: number } | null;
  openSource: boolean;
  benchmarks: Partial<Record<BenchmarkKey, BenchmarkMetric>>;
  overall: number | null;
  coverage: number;
  updatedAt: string;
}

export interface WatchlistModel {
  id: string;
  name: string;
  vendor: string;
  country: string;
  releaseDate: string;
  reason: string;
  sourceUrl: string;
}

export interface LeaderboardRow {
  rank: number;
  id: string;
  name: string;
  vendor: string;
  openSource: boolean;
  score: number;
  coverage: number;
}

export interface Dimension {
  key: DimensionKey;
  label: string;
  desc: string;
  benchmark?: string;
  sourceUrl?: string;
}

export interface Leaderboard {
  generatedAt: string;
  modelsUpdatedAt: string;
  weights: Record<BenchmarkKey, number>;
  overallMinCoverage: number;
  dimensions: Dimension[];
  boards: Record<DimensionKey, LeaderboardRow[]>;
  insight: string;
}

export interface SiteConfig {
  siteName: string;
  timezone: string;
  weights: Record<BenchmarkKey, number>;
  overallMinCoverage: number;
  maxReportItems: number;
}

export interface SiteMeta {
  lastRunAt: string | null;
  lastReportDate: string | null;
  lastModelsUpdate: string | null;
  lastRun?: {
    fetched: number;
    selected: number;
    errors: number;
    failedSources?: string[];
    generatedBy: "llm" | "fallback";
  };
}
