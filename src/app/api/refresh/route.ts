import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const unauthorized = () => NextResponse.json({ ok: false, error: "未授权" }, { status: 401 });
const notConfigured = (missing: string[]) =>
  NextResponse.json({ ok: false, error: "刷新接口未配置", missing }, { status: 503 });

export async function GET() {
  return NextResponse.json({
    ok: true,
    info: "POST 到此接口并携带 Authorization: Bearer <CRON_SECRET>，可触发 GitHub Actions 的 workflow_dispatch。",
    body: { models: "true 时同时校准模型榜" },
  });
}

export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  const authorization = request.headers.get("authorization");
  if (!secret || authorization !== `Bearer ${secret}`) return unauthorized();

  const token = process.env.GITHUB_TOKEN;
  const repo = process.env.GITHUB_REPO;
  const workflow = process.env.GITHUB_WORKFLOW || "daily.yml";
  const ref = process.env.GITHUB_REF || "main";

  const missing = [
    !token ? "GITHUB_TOKEN" : null,
    !repo ? "GITHUB_REPO" : null,
  ].filter((value): value is string => Boolean(value));
  if (missing.length) return notConfigured(missing);

  let forceModels = false;
  try {
    const body = (await request.json()) as { models?: boolean | string };
    forceModels = body?.models === true || body?.models === "true";
  } catch {
    forceModels = false;
  }

  const response = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/${workflow}/dispatches`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      accept: "application/vnd.github+json",
      "content-type": "application/json",
      "user-agent": "ai-daily-refresh",
    },
    body: JSON.stringify({
      ref,
      inputs: { force_models: forceModels ? "true" : "false" },
    }),
  });

  if (!response.ok) {
    const detail = await response.text();
    return NextResponse.json(
      { ok: false, error: `GitHub API ${response.status}`, detail: detail.slice(0, 500) },
      { status: 502 },
    );
  }

  return NextResponse.json({
    ok: true,
    dispatched: true,
    repo,
    workflow,
    ref,
    forceModels,
  });
}
