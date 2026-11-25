import { collectAll } from "./lib/sources.mjs";
import { mergeSourceHealth } from "./lib/source-health.mjs";
import { filePath, nowISO, readJSON, writeJSON } from "./lib/utils.mjs";

const previous = readJSON(filePath("data/source-health.json"), { sources: [] });
const { sourceRuns, errors } = await collectAll();
const attemptedAt = nowISO();
const health = mergeSourceHealth(previous, sourceRuns, attemptedAt);
writeJSON(filePath("data/source-health.json"), health);
for (const run of sourceRuns) {
  console.log(`[source] ${run.name} · ${run.status} · ${run.fetched} 条 · ${run.durationMs}ms${run.error ? ` · ${run.error}` : ""}`);
}
console.log(`[sources] ${sourceRuns.length} 个渠道 · ${errors.length} 个失败 · data/source-health.json`);
if (errors.length) process.exitCode = 1;
