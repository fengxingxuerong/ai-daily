import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { RefreshJobResponse, RefreshJobStatus } from "./refresh-intent";

const ROOT = process.cwd();
const MAX_JOB_AGE_MS = 60 * 60_000;

type LocalRefreshJob = {
  id: string;
  status: RefreshJobStatus;
  mode: "local";
  createdAt: number;
  completedAt?: number;
  reportDate: string;
  headline?: string;
  itemCount?: number;
  error?: string;
};

type GithubJobPayload = {
  mode: "github";
  dispatchedAt: number;
  repo: string;
  workflow: string;
  ref: string;
  runId?: number;
};

type GithubRun = {
  id: number;
  status: "queued" | "in_progress" | "completed";
  conclusion: string | null;
  created_at: string;
};

const localJobs = new Map<string, LocalRefreshJob>();
let activeLocalJobId: string | null = null;

function todayShanghai() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function readReportSummary(date: string) {
  try {
    const report = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "reports", `${date}.json`), "utf8")) as {
      headline?: string;
      items?: unknown[];
    };
    return {
      headline: typeof report.headline === "string" ? report.headline : undefined,
      itemCount: Array.isArray(report.items) ? report.items.length : undefined,
    };
  } catch {
    return {};
  }
}

function readLastRunAt() {
  try {
    const meta = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "meta.json"), "utf8")) as { lastRunAt?: string };
    return meta.lastRunAt || "";
  } catch {
    return "";
  }
}

function runPipeline(date: string) {
  return new Promise<void>((resolve, reject) => {
    const child = spawn(process.execPath, ["scripts/pipeline.mjs", `--date=${date}`], {
      cwd: ROOT,
      env: process.env,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let output = "";
    const capture = (chunk: Buffer) => {
      output = `${output}${chunk.toString("utf8")}`.slice(-4_000);
    };
    child.stdout?.on("data", capture);
    child.stderr?.on("data", capture);
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`pipeline exited ${code}: ${output}`));
    });
  });
}

export function hasActiveLocalRefresh() {
  return Boolean(activeLocalJobId);
}

export function startLocalRefresh(options: { date?: string; runner?: (date: string) => Promise<void> } = {}) {
  if (activeLocalJobId) {
    return { ok: false as const, error: "已经有一份日报正在更新，请等当前任务完成。" };
  }

  const now = Date.now();
  for (const [id, job] of localJobs) {
    if (now - job.createdAt > MAX_JOB_AGE_MS) localJobs.delete(id);
  }

  const date = options.date || todayShanghai();
  const id = randomUUID();
  const job: LocalRefreshJob = { id, status: "running", mode: "local", createdAt: now, reportDate: date };
  localJobs.set(id, job);
  activeLocalJobId = id;

  void Promise.resolve()
    .then(() => (options.runner || runPipeline)(date))
    .then(() => {
      job.status = "completed";
      job.completedAt = Date.now();
      Object.assign(job, readReportSummary(date));
    })
    .catch((error: unknown) => {
      job.status = "failed";
      job.completedAt = Date.now();
      job.error = "日报更新失败，旧页面内容已保留。";
      console.error("[assistant:refresh]", error instanceof Error ? error.message : String(error));
    })
    .finally(() => {
      if (activeLocalJobId === id) activeLocalJobId = null;
    });

  return { ok: true as const, jobId: id, status: job.status, mode: job.mode, reportDate: date };
}

export function getLocalRefreshJob(jobId: string): RefreshJobResponse | null {
  const job = localJobs.get(jobId);
  if (!job) return null;
  return {
    ok: true,
    jobId: job.id,
    status: job.status,
    mode: job.mode,
    reportDate: job.reportDate,
    headline: job.headline,
    itemCount: job.itemCount,
    error: job.error,
  };
}

function githubConfig() {
  const token = process.env.GITHUB_TOKEN || "";
  const repo = process.env.GITHUB_REPO || "";
  const workflow = process.env.GITHUB_WORKFLOW || "daily.yml";
  const ref = (process.env.GITHUB_REF || "main").replace(/^refs\/heads\//, "");
  return { token, repo, workflow, ref };
}

export function canDispatchGithubRefresh() {
  const config = githubConfig();
  return Boolean(config.token && config.repo);
}

export function canRunLocalRefresh() {
  return process.env.VERCEL !== "1" || process.env.ALLOW_LOCAL_REFRESH === "true";
}

function encodeGithubJob(payload: GithubJobPayload) {
  return Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
}

function decodeGithubJob(jobId: string): GithubJobPayload | null {
  try {
    const value = JSON.parse(Buffer.from(jobId, "base64url").toString("utf8")) as GithubJobPayload;
    if (
      value.mode !== "github" ||
      !Number.isFinite(value.dispatchedAt) ||
      typeof value.repo !== "string" ||
      typeof value.workflow !== "string" ||
      typeof value.ref !== "string"
    ) {
      return null;
    }
    return value;
  } catch {
    return null;
  }
}

async function githubRequest(config: ReturnType<typeof githubConfig>, endpoint: string, init?: RequestInit) {
  const response = await fetch(`https://api.github.com/repos/${config.repo}${endpoint}`, {
    ...init,
    signal: init?.signal ?? AbortSignal.timeout(15_000),
    headers: {
      authorization: `Bearer ${config.token}`,
      accept: "application/vnd.github+json",
      "content-type": "application/json",
      "user-agent": "ai-daily-assistant-refresh",
      ...init?.headers,
    },
  });
  if (!response.ok) throw new Error(`GitHub API ${response.status}`);
  return response;
}

export async function dispatchGithubRefresh() {
  const config = githubConfig();
  if (!config.token || !config.repo) throw new Error("线上更新尚未配置 GITHUB_TOKEN 或 GITHUB_REPO。");

  const dispatchedAt = Date.now();
  await githubRequest(config, `/actions/workflows/${config.workflow}/dispatches`, {
    method: "POST",
    body: JSON.stringify({ ref: config.ref, inputs: {} }),
  });

  const payload: GithubJobPayload = {
    mode: "github",
    dispatchedAt,
    repo: config.repo,
    workflow: config.workflow,
    ref: config.ref,
  };
  return {
    ok: true as const,
    jobId: encodeGithubJob(payload),
    status: "queued" as const,
    mode: "github" as const,
    reportDate: todayShanghai(),
  };
}

export async function getGithubRefreshJob(jobId: string): Promise<RefreshJobResponse | null> {
  const payload = decodeGithubJob(jobId);
  if (!payload) return null;
  const config = githubConfig();
  if (!config.token || config.repo !== payload.repo) return null;

  let run: GithubRun | undefined;
  if (payload.runId) {
    const response = await githubRequest(config, `/actions/runs/${payload.runId}`);
    run = (await response.json()) as GithubRun;
  } else {
    const response = await githubRequest(
      config,
      `/actions/workflows/${payload.workflow}/runs?event=workflow_dispatch&per_page=10`,
    );
    const data = (await response.json()) as { workflow_runs?: GithubRun[] };
    const threshold = new Date(payload.dispatchedAt - 5_000).toISOString();
    run = data.workflow_runs?.find((candidate) => candidate.created_at >= threshold);
  }

  const nextJobId = run && run.id !== payload.runId ? encodeGithubJob({ ...payload, runId: run.id }) : jobId;
  const base = { ok: true as const, jobId: nextJobId, mode: "github" as const, reportDate: todayShanghai() };
  if (!run) return { ...base, status: "queued" };
  if (run.status === "queued") return { ...base, status: "queued" };
  if (run.status === "in_progress") return { ...base, status: "running" };

  if (run.conclusion !== "success") {
    return { ...base, status: "failed", error: "GitHub Actions 更新失败，旧页面内容已保留。" };
  }

  const lastRunAt = Date.parse(readLastRunAt());
  if (!Number.isFinite(lastRunAt) || lastRunAt <= payload.dispatchedAt) {
    return { ...base, status: "deploying" };
  }

  return { ...base, status: "completed", ...readReportSummary(todayShanghai()) };
}
