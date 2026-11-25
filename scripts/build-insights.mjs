import { filePath, nowISO, readJSON, writeJSON } from "./lib/utils.mjs";
import { buildInsights } from "./lib/intelligence.mjs";

const index = readJSON(filePath("data/reports/index.json"), []);
const reports = index
  .slice(0, 60)
  .map((entry) => readJSON(filePath("data/reports", `${entry.date}.json`), null))
  .filter(Boolean);
if (!reports.length) throw new Error("没有可用的日报数据");
const insights = buildInsights(reports, nowISO());
writeJSON(filePath("data/insights.json"), insights);
console.log(`[insights] ${insights.weekly.length} 周报 · ${insights.trends.length} 话题 · ${insights.events.length} 事件`);
