import { collectGitHub } from "./lib/sources.mjs";
import { buildGithubTrends } from "./lib/github-trends.mjs";
import { filePath, nowISO, readJSON, writeJSON } from "./lib/utils.mjs";

const previous = readJSON(filePath("data/github-trends.json"), { repos: [] });
const { items, errors } = await collectGitHub();
const trends = buildGithubTrends(previous, items, nowISO());
writeJSON(filePath("data/github-trends.json"), trends);
for (const error of errors) console.warn(`[github] ${error.source} 失败：${error.message}`);
console.log(`[github] ${trends.repos.filter((repo) => repo.active).length} 个活跃项目 · ${trends.repos.filter((repo) => repo.change24h !== null).length} 个可计算 24h 增速`);
if (errors.length) process.exitCode = 1;
