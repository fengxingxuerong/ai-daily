import path from "node:path";
import { pathToFileURL } from "node:url";
import { readJSON } from "./lib/utils.mjs";

export function buildNotification({ status = "success", meta = {}, index = [], siteUrl = "", runUrl = "" }) {
  const latest = index[0] || {};
  const reportUrl = latest.date && siteUrl ? `${siteUrl.replace(/\/$/, "")}/archive/${latest.date}` : siteUrl;
  if (status !== "success") {
    return {
      title: "AI 日报更新失败",
      text: [
        "AI 日报流水线失败，线上旧内容已保留。",
        meta.lastReportDate ? `最近成功日报：${meta.lastReportDate}` : "尚无成功日报",
        runUrl ? `查看运行：${runUrl}` : "",
      ].filter(Boolean).join("\n"),
      status,
      reportDate: meta.lastReportDate || null,
      headline: null,
      url: runUrl || siteUrl,
    };
  }
  return {
    title: latest.headline || "AI 日报已更新",
    text: [
      `${latest.date || "今天"}的 AI 日报已更新。`,
      latest.headline ? `头条：${latest.headline}` : "",
      typeof meta.lastRun?.selected === "number" ? `精选：${meta.lastRun.selected} 条` : "",
      typeof meta.lastRun?.errors === "number" ? `来源错误：${meta.lastRun.errors} 个` : "",
      reportUrl ? `阅读：${reportUrl}` : "",
    ].filter(Boolean).join("\n"),
    status,
    reportDate: latest.date || meta.lastReportDate || null,
    headline: latest.headline || null,
    url: reportUrl || siteUrl,
  };
}

async function postJSON(url, body, headers = {}) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
}

function safeNotifyError(error) {
  return String(error?.message || error)
    .replace(/https?:\/\/\S+/gi, "[url]")
    .replace(process.env.TELEGRAM_BOT_TOKEN || "\u0000", "[token]")
    .slice(0, 240);
}

function configuredChannels() {
  const channels = [];
  if (process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID) channels.push("telegram");
  if (process.env.FEISHU_WEBHOOK_URL) channels.push("feishu");
  if (process.env.SLACK_WEBHOOK_URL) channels.push("slack");
  if (process.env.GENERIC_WEBHOOK_URL) channels.push("webhook");
  if (process.env.RESEND_API_KEY && process.env.NOTIFY_EMAIL_TO && process.env.NOTIFY_EMAIL_FROM) channels.push("email");
  return channels;
}

async function send(channel, notification) {
  if (channel === "telegram") {
    await postJSON(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      chat_id: process.env.TELEGRAM_CHAT_ID,
      text: `${notification.title}\n\n${notification.text}`,
      disable_web_page_preview: true,
    });
  } else if (channel === "feishu") {
    await postJSON(process.env.FEISHU_WEBHOOK_URL, { msg_type: "text", content: { text: `${notification.title}\n\n${notification.text}` } });
  } else if (channel === "slack") {
    await postJSON(process.env.SLACK_WEBHOOK_URL, { text: `${notification.title}\n\n${notification.text}` });
  } else if (channel === "webhook") {
    await postJSON(process.env.GENERIC_WEBHOOK_URL, notification);
  } else if (channel === "email") {
    await postJSON("https://api.resend.com/emails", {
      from: process.env.NOTIFY_EMAIL_FROM,
      to: process.env.NOTIFY_EMAIL_TO.split(",").map((value) => value.trim()).filter(Boolean),
      subject: notification.title,
      text: notification.text,
    }, { authorization: `Bearer ${process.env.RESEND_API_KEY}` });
  }
}

async function main() {
  const status = process.argv.find((arg) => arg.startsWith("--status="))?.slice(9) || process.env.JOB_STATUS || "success";
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || process.env.SITE_URL || "";
  const runUrl = process.env.GITHUB_RUN_ID && process.env.GITHUB_REPOSITORY
    ? `${process.env.GITHUB_SERVER_URL || "https://github.com"}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}`
    : "";
  const meta = readJSON(path.join(process.cwd(), "data", "meta.json"), {});
  const index = readJSON(path.join(process.cwd(), "data", "reports", "index.json"), []);
  const notification = buildNotification({ status, meta, index, siteUrl, runUrl });
  const channels = configuredChannels();
  if (!channels.length) {
    console.log("[notify] 未配置通知渠道，跳过");
    return;
  }
  const results = await Promise.allSettled(channels.map((channel) => send(channel, notification)));
  const failures = [];
  results.forEach((result, index) => {
    if (result.status === "fulfilled") console.log(`[notify] ${channels[index]} 已发送`);
    else failures.push(`${channels[index]}: ${safeNotifyError(result.reason)}`);
  });
  if (failures.length) throw new Error(failures.join("; "));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(`[notify] ${error.message}`);
    process.exitCode = 1;
  });
}
