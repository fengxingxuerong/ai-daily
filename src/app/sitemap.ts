import type { MetadataRoute } from "next";
import { getReports } from "@/lib/data";
import { absoluteUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const reports = getReports();
  const latestGeneratedAt = reports[0] ? new Date(reports[0].generatedAt) : undefined;

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: absoluteUrl("/"), lastModified: latestGeneratedAt, changeFrequency: "daily", priority: 1 },
    { url: absoluteUrl("/bilibili"), lastModified: latestGeneratedAt, changeFrequency: "daily", priority: 0.7 },
    { url: absoluteUrl("/github"), lastModified: latestGeneratedAt, changeFrequency: "daily", priority: 0.7 },
    { url: absoluteUrl("/models"), changeFrequency: "weekly", priority: 0.8 },
    { url: absoluteUrl("/leaderboard"), changeFrequency: "weekly", priority: 0.8 },
    { url: absoluteUrl("/trends"), lastModified: latestGeneratedAt, changeFrequency: "daily", priority: 0.7 },
    { url: absoluteUrl("/weekly"), lastModified: latestGeneratedAt, changeFrequency: "weekly", priority: 0.7 },
    { url: absoluteUrl("/status"), lastModified: latestGeneratedAt, changeFrequency: "daily", priority: 0.5 },
    { url: absoluteUrl("/archive"), changeFrequency: "daily", priority: 0.6 },
    { url: absoluteUrl("/subscribe"), changeFrequency: "monthly", priority: 0.6 },
    { url: absoluteUrl("/about"), changeFrequency: "monthly", priority: 0.4 },
  ];

  const reportRoutes: MetadataRoute.Sitemap = reports.map((report) => ({
    url: absoluteUrl(`/archive/${report.date}`),
    lastModified: new Date(report.generatedAt),
    changeFrequency: "never",
    priority: 0.7,
  }));

  return [...staticRoutes, ...reportRoutes];
}
