import fs from "node:fs";
import path from "node:path";
import type { GithubTrends, Insights, Leaderboard, LibraryItem, ModelEntry, Report, ReportMeta, SiteConfig, SiteMeta, SourceHealth, WatchlistModel } from "./types";
import { DIMENSIONS, buildBoards, withBenchmarks } from "./scoring";

const DATA_DIR = path.join(process.cwd(), "data");

function readJSON<T>(file: string, fallback: T): T {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")) as T;
  } catch {
    return fallback;
  }
}

export function getConfig(): SiteConfig {
  return readJSON<SiteConfig>(path.join(DATA_DIR, "config.json"), {
    siteName: "AI 日报",
    timezone: "Asia/Shanghai",
    weights: { coding: 0.4, reasoning: 0.3, toolUse: 0.3 },
    overallMinCoverage: 1,
    maxReportItems: 24,
  });
}

export function getMeta(): SiteMeta {
  return readJSON<SiteMeta>(path.join(DATA_DIR, "meta.json"), {
    lastRunAt: null,
    lastReportDate: null,
    lastModelsUpdate: null,
  });
}

export function getModels(): ModelEntry[] {
  const config = getConfig();
  const doc = readJSON<{ models: ModelEntry[] }>(path.join(DATA_DIR, "models.json"), { models: [] });
  return withBenchmarks(doc.models || [], config.weights, config.overallMinCoverage);
}

export function getWatchlist(): WatchlistModel[] {
  const doc = readJSON<{ watchlist?: WatchlistModel[] }>(path.join(DATA_DIR, "models.json"), { watchlist: [] });
  return doc.watchlist || [];
}

export function getReports(): ReportMeta[] {
  const index = readJSON<ReportMeta[]>(path.join(DATA_DIR, "reports", "index.json"), []);
  if (index.length) return [...index].sort((a, b) => b.date.localeCompare(a.date));

  const dir = path.join(DATA_DIR, "reports");
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((file) => /^\d{4}-\d{2}-\d{2}\.json$/.test(file))
    .map((file) => {
      const report = readJSON<Report | null>(path.join(dir, file), null);
      if (!report) return null;
      return {
        date: report.date,
        headline: report.headline,
        itemCount: report.items.length,
        generatedAt: report.generatedAt,
        generatedBy: report.generatedBy,
      } satisfies ReportMeta;
    })
    .filter((item): item is ReportMeta => Boolean(item))
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function getReport(date: string): Report | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  return readJSON<Report | null>(path.join(DATA_DIR, "reports", `${date}.json`), null);
}

export function getLatestReport(): Report | null {
  const reports = getReports();
  return reports.length ? getReport(reports[0].date) : null;
}

export function getAllItems(limitReports = 30): LibraryItem[] {
  return getReports()
    .slice(0, limitReports)
    .flatMap((entry) => {
      const report = getReport(entry.date);
      if (!report) return [];
      return report.items.map((item) => ({ ...item, date: report.date, key: `${report.date}:${item.id}` }));
    })
    .sort((a, b) => b.date.localeCompare(a.date) || b.importance - a.importance);
}

export function getRecentItems(options: { source?: string; days?: number; limit?: number } = {}): LibraryItem[] {
  const days = options.days ?? 7;
  const cutoff = new Date();
  cutoff.setUTCDate(cutoff.getUTCDate() - days + 1);
  const cutoffDate = cutoff.toISOString().slice(0, 10);
  return getAllItems(60)
    .filter((item) => item.date >= cutoffDate)
    .filter((item) => !options.source || item.source === options.source)
    .slice(0, options.limit ?? 100);
}

export function getInsights(): Insights {
  return readJSON<Insights>(path.join(DATA_DIR, "insights.json"), { generatedAt: "", weekly: [], trends: [], events: [] });
}

export function getSourceHealth(): SourceHealth {
  return readJSON<SourceHealth>(path.join(DATA_DIR, "source-health.json"), { updatedAt: "", sources: [] });
}

export function getGithubTrends(): GithubTrends {
  return readJSON<GithubTrends>(path.join(DATA_DIR, "github-trends.json"), { generatedAt: "", repos: [] });
}

export function getLeaderboard(): Leaderboard {
  const config = getConfig();
  const models = getModels();
  const stored = readJSON<Partial<Leaderboard>>(path.join(DATA_DIR, "leaderboard.json"), {});
  return {
    generatedAt: stored.generatedAt ?? new Date().toISOString(),
    modelsUpdatedAt: stored.modelsUpdatedAt ?? "",
    weights: stored.weights ?? config.weights,
    overallMinCoverage: stored.overallMinCoverage ?? config.overallMinCoverage,
    dimensions: stored.dimensions?.length ? stored.dimensions : DIMENSIONS,
    boards: stored.boards ?? buildBoards(models),
    insight: stored.insight ?? "",
  };
}

export function getModelById(id: string): ModelEntry | undefined {
  return getModels().find((model) => model.id === id);
}
