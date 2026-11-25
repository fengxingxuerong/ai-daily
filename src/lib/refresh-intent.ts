export type RefreshJobStatus = "queued" | "running" | "deploying" | "completed" | "failed";

export type RefreshJobResponse = {
  ok: true;
  jobId: string;
  status: RefreshJobStatus;
  mode: "local" | "github";
  reportDate?: string;
  headline?: string;
  itemCount?: number;
  error?: string;
};

const UPDATE_VERBS = "(?:更新|刷新|重新生成|重跑|生成)";
const REPORT_NOUN = "(?:ai\\s*日报|日报)";
const REFRESH_PATTERNS = [
  new RegExp(`${UPDATE_VERBS}.{0,8}(?:今天|今日)?.{0,6}${REPORT_NOUN}`, "i"),
  new RegExp(`${REPORT_NOUN}.{0,8}${UPDATE_VERBS}`, "i"),
];
const QUESTION_PATTERN = /(?:怎么|如何|为什么|能否|能不能|是否可以|是否会|懂不懂)/i;

export function isRefreshRequest(text: string) {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (!normalized || QUESTION_PATTERN.test(normalized)) return false;
  return REFRESH_PATTERNS.some((pattern) => pattern.test(normalized));
}
