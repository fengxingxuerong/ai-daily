import path from "node:path";
import { pathToFileURL } from "node:url";
import { ROOT, readJSON, todayShanghai } from "./lib/utils.mjs";

function ageHours(value, now) {
  const time = Date.parse(value || "");
  return Number.isFinite(time) ? (now - time) / 3_600_000 : null;
}

export function evaluateFreshness({ meta, index, report, expectedDate, now = Date.now(), maxAgeHours = 30, maxSourceErrors = 2, allowFallback = false }) {
  const errors = [];
  const warnings = [];
  const latest = Array.isArray(index) ? index[0] : null;
  const runAge = ageHours(meta?.lastRunAt, now);
  const reportAge = ageHours(report?.generatedAt, now);

  if (meta?.lastReportDate !== expectedDate) errors.push(`meta.lastReportDate 应为 ${expectedDate}，实际为 ${meta?.lastReportDate || "缺失"}`);
  if (latest?.date !== expectedDate) errors.push(`日报索引首项应为 ${expectedDate}，实际为 ${latest?.date || "缺失"}`);
  if (!report || report.date !== expectedDate) errors.push(`${expectedDate}.json 缺失或日期不匹配`);
  if (runAge === null) errors.push("meta.lastRunAt 缺失或不是合法时间");
  else if (runAge > maxAgeHours) errors.push(`最近成功运行已过去 ${runAge.toFixed(1)} 小时，超过 ${maxAgeHours} 小时`);
  else if (runAge < -0.25) errors.push("meta.lastRunAt 是未来时间，请检查系统时钟");
  if (reportAge === null) errors.push("日报 generatedAt 缺失或不是合法时间");
  else if (reportAge > maxAgeHours) errors.push(`日报已过去 ${reportAge.toFixed(1)} 小时，超过 ${maxAgeHours} 小时`);
  else if (reportAge < -0.25) errors.push("日报 generatedAt 是未来时间，请检查系统时钟");
  if (!Number.isInteger(meta?.lastRun?.selected) || meta.lastRun.selected <= 0) errors.push("最近运行没有产出有效条目");
  if (!Number.isInteger(meta?.lastRun?.errors) || meta.lastRun.errors < 0) errors.push("最近运行缺少有效的来源错误计数");
  else if (meta.lastRun.errors > maxSourceErrors) errors.push(`来源错误 ${meta.lastRun.errors} 个，超过允许的 ${maxSourceErrors} 个`);
  else if (meta.lastRun.errors > 0) warnings.push(`最近运行有 ${meta.lastRun.errors} 个来源错误`);
  if (meta?.lastRun?.generatedBy !== "llm" && !allowFallback) errors.push("最近运行使用了降级摘录， scheduled 发布要求 LLM 生成成功");

  return { ok: errors.length === 0, expectedDate, runAge, reportAge, errors, warnings };
}

function main() {
  const dataDir = path.resolve(process.env.FRESHNESS_DATA_DIR || path.join(ROOT, "data"));
  const expectedDate = process.env.FRESHNESS_DATE || todayShanghai();
  const maxAgeHours = Number(process.env.FRESHNESS_MAX_AGE_HOURS || 30);
  const maxSourceErrors = Number(process.env.FRESHNESS_MAX_SOURCE_ERRORS || 2);
  const allowFallback = process.env.FRESHNESS_ALLOW_FALLBACK === "true";
  if (!Number.isFinite(maxAgeHours) || maxAgeHours <= 0) throw new Error("FRESHNESS_MAX_AGE_HOURS 必须是正数");
  if (!Number.isInteger(maxSourceErrors) || maxSourceErrors < 0) throw new Error("FRESHNESS_MAX_SOURCE_ERRORS 必须是非负整数");

  const meta = readJSON(path.join(dataDir, "meta.json"), null);
  const index = readJSON(path.join(dataDir, "reports", "index.json"), null);
  const report = readJSON(path.join(dataDir, "reports", `${expectedDate}.json`), null);
  const result = evaluateFreshness({ meta, index, report, expectedDate, maxAgeHours, maxSourceErrors, allowFallback });
  if (process.argv.includes("--json")) console.log(JSON.stringify(result, null, 2));
  else {
    for (const warning of result.warnings) console.warn(`[freshness] 警告：${warning}`);
    for (const error of result.errors) console.error(`[freshness] ${error}`);
    console.log(result.ok ? `[freshness] ${expectedDate} 日报新鲜度与来源健康检查通过` : `[freshness] 检查失败，保留旧页面并等待人工处理`);
  }
  if (!result.ok) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
