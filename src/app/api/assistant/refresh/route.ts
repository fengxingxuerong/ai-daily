import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { refreshRateLimitAsync } from "@/lib/assistant-rate-limit";
import {
  canDispatchGithubRefresh,
  canRunLocalRefresh,
  dispatchGithubRefresh,
  getGithubRefreshJob,
  getLocalRefreshJob,
  startLocalRefresh,
} from "@/lib/refresh-jobs";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function identityOf(request: Request) {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "local";
}

function isSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "cache-control": "no-store" } });
}

export async function GET(request: Request) {
  const jobId = new URL(request.url).searchParams.get("jobId") || "";
  if (!jobId || jobId.length > 2_048) return json({ ok: false, error: "任务编号无效。" }, 400);

  const local = getLocalRefreshJob(jobId);
  if (local) {
    if (local.status === "completed") revalidatePath("/", "layout");
    return json(local);
  }

  try {
    const github = await getGithubRefreshJob(jobId);
    if (github) return json(github);
    return json({ ok: false, error: "任务状态已丢失，请刷新页面查看最新日报。" }, 404);
  } catch (error) {
    console.error("[assistant:refresh:status]", error instanceof Error ? error.message : String(error));
    return json({ ok: false, error: "暂时无法读取更新状态，请稍后重试。" }, 502);
  }
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return json({ ok: false, error: "请求来源不受支持。" }, 403);

  const limit = await refreshRateLimitAsync(identityOf(request));
  if (!limit.allowed) {
    if (limit.unavailable) return json({ ok: false, error: "更新限流服务暂不可用，请稍后重试。" }, 503);
    return json({ ok: false, error: `更新任务过于频繁，${Math.ceil(limit.retryAfter / 60)} 分钟后再试。` }, 429);
  }

  try {
    if (canDispatchGithubRefresh()) return json(await dispatchGithubRefresh(), 202);
    if (canRunLocalRefresh()) {
      const result = startLocalRefresh();
      if (!result.ok) return json({ ok: false, error: result.error }, 409);
      return json(result, 202);
    }
    return json(
      { ok: false, error: "线上更新尚未配置。请设置 GITHUB_TOKEN 和 GITHUB_REPO 后重试。" },
      503,
    );
  } catch (error) {
    console.error("[assistant:refresh:start]", error instanceof Error ? error.message : String(error));
    return json({ ok: false, error: "更新任务启动失败，请稍后重试。" }, 502);
  }
}
