/**
 * 站点级常量与规范化 URL。
 * 优先级：显式环境变量 → Vercel 生产域名 → 本地开发地址。
 * 所有绝对 URL（canonical / og:image / RSS / sitemap）都从这里取，避免各页各写一份。
 */
function resolveSiteUrl() {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, "");

  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim() || process.env.VERCEL_URL?.trim();
  if (vercel) return `https://${vercel.replace(/^https?:\/\//, "").replace(/\/+$/, "")}`;

  return "http://localhost:3000";
}

export const SITE_URL = resolveSiteUrl();
export const SITE_NAME = "AI 日报";
export const SITE_TAGLINE = "每日 AI 资讯与模型能力榜单";
export const SITE_DESCRIPTION =
  "每天自动抓取 B 站、Hacker News、arXiv、GitHub、微博与 AI 媒体的最新资讯，由 LLM 筛选、改写并维护一份大模型能力矩阵与智能榜单。";
export const SITE_LOCALE = "zh_CN";

export function absoluteUrl(pathname: string) {
  return `${SITE_URL}${pathname.startsWith("/") ? pathname : `/${pathname}`}`;
}
