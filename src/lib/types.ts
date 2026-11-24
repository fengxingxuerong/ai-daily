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

export interface ReportMeta {
  date: string;
  headline: string;
  itemCount: number;
  generatedAt: string;
  generatedBy: "llm" | "fallback";
}

export type ScoreKey =
  | "frontend"
  | "backend"
  | "coding"
  | "reasoning"
  | "longContext"
  | "chinese"
  | "toolUse"
  | "value";

export type DimensionKey = "overall" | ScoreKey;

export type ModelScores = Record<ScoreKey, number>;

export interface ModelEntry {
  id: string;
  name: string;
  vendor: string;
  country: string;
  releaseDate: string;
  contextWindow: number;
  price: { input: number; output: number };
  openSource: boolean;
  scores: ModelScores;
  overall: number;
  trend: number;
  strengths: string[];
  weaknesses: string[];
  bestFor: string;
  evidence: { title: string; url: string }[];
  updatedAt: string;
  confidence?: string;
}

export interface LeaderboardRow {
  rank: number;
  id: string;
  name: string;
  vendor: string;
  openSource: boolean;
  score: number;
  trend: number;
}

export interface Dimension {
  key: DimensionKey;
  label: string;
  desc: string;
}

export interface Leaderboard {
  generatedAt: string;
  modelsUpdatedAt: string;
  weights: Record<ScoreKey, number>;
  dimensions: Dimension[];
  boards: Record<DimensionKey, LeaderboardRow[]>;
  insight: string;
}

export interface SiteConfig {
  siteName: string;
  timezone: string;
  weights: Record<ScoreKey, number>;
  maxScoreDeltaPerUpdate: number;
  maxModelsPerUpdate: number;
  maxReportItems: number;
  modelsUpdateWeekday: number;
}

export interface SiteMeta {
  lastRunAt: string | null;
  lastReportDate: string | null;
  lastModelsUpdate: string | null;
  lastRun?: {
    fetched: number;
    selected: number;
    errors: number;
    generatedBy: "llm" | "fallback";
  };
}
