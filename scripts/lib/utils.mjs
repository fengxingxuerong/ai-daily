import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export const ROOT = path.resolve(import.meta.dirname, "..", "..");

export const CATEGORIES = [
  "模型发布",
  "产品应用",
  "开源项目",
  "研究论文",
  "行业动态",
  "教程观点",
  "硬件算力",
  "智能体",
  "免费资源",
];

/** 明显属于「白嫖 / 免费额度」的信号词。只用强信号，裸「免费」「free」不参与判定。 */
export const FREE_TERMS = [
  "白嫖",
  "限免",
  "限时免费",
  "免费额度",
  "免费 apikey",
  "免费 api",
  "免费 api key",
  "免费试用",
  "免费算力",
  "免费调用",
  "免费领取",
  "免费开放",
  "免费 token",
  "free tier",
  "free plan",
  "free api",
  "free credit",
  "no cost",
];

/** 「free ... api/key/credits」这类连续搭配，覆盖 "Permanent Free LLM API (API Keys)" 这种写法。 */
const FREE_PATTERN = /\bfree\b[\s\w-]{0,24}\b(api|apis|key|keys|credit|credits|tier|plan|token|tokens|quota)\b/i;

export function isFreebie(text = "") {
  const t = String(text).toLowerCase();
  return FREE_TERMS.some((term) => t.includes(term)) || FREE_PATTERN.test(t);
}

export const AI_TERMS = [
  "ai",
  "a.i.",
  "agi",
  "人工智能",
  "大模型",
  "大语言模型",
  "语言模型",
  "多模态",
  "生成式",
  "llm",
  "gpt",
  "chatgpt",
  "claude",
  "gemini",
  "deepseek",
  "qwen",
  "通义",
  "千问",
  "文心",
  "豆包",
  "kimi",
  "智谱",
  "glm",
  "grok",
  "llama",
  "mistral",
  "sora",
  "midjourney",
  "stable diffusion",
  "agent",
  "智能体",
  "机器学习",
  "深度学习",
  "神经网络",
  "推理模型",
  "算力",
  "英伟达",
  "nvidia",
  "openai",
  "anthropic",
  "hugging face",
  "transformer",
  "rag",
  "微调",
  "模型训练",
  "具身智能",
  "自动驾驶",
  "world model",
  "世界模型",
  "mcp",
  "model context protocol",
  "copilot",
  "agentic",
  "function calling",
  "工具调用",
  "多智能体",
];

export function readJSON(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return fallback;
  }
}

export function writeJSON(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(value, null, 2) + "\n", "utf8");
}

export function filePath(...parts) {
  return path.join(ROOT, ...parts);
}

export function asArray(value) {
  if (value == null) return [];
  return Array.isArray(value) ? value : [value];
}

export function textOf(value) {
  if (value == null) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);
  if (Array.isArray(value)) return value.map(textOf).join("");
  if (typeof value === "object") {
    if (typeof value["#text"] === "string") return value["#text"];
    if (typeof value.__cdata === "string") return value.__cdata;
  }
  return "";
}

const ENTITIES = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  hellip: "…",
  mdash: "—",
  ndash: "–",
  ldquo: "“",
  rdquo: "”",
  lsquo: "‘",
  rsquo: "’",
};

export function decodeEntities(input = "") {
  // 源站正文是不可信输入：&#x110000; 这类越界码点会让 fromCodePoint 抛
  // RangeError，把整源抓取打死。越界/代理区码点原样保留，不抛错。
  const fromCode = (code, raw) =>
    code >= 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff)
      ? String.fromCodePoint(code)
      : raw;
  return String(input)
    .replace(/&#x([0-9a-f]+);/gi, (raw, hex) => fromCode(parseInt(hex, 16), raw))
    .replace(/&#(\d+);/g, (raw, num) => fromCode(Number(num), raw))
    .replace(/&([a-z]+);/gi, (match, name) => ENTITIES[name.toLowerCase()] ?? match);
}

export function stripHtml(input = "") {
  return decodeEntities(
    String(input)
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/\s+/g, " ")
    .trim();
}

export function truncate(input = "", max = 200) {
  const text = String(input).trim();
  if (max <= 0) return "";
  if (text.length <= max) return text;
  // 按码点切，避免把 emoji 的代理对劈成孤立代理写进 JSON。
  return [...text].slice(0, max - 1).join("").trimEnd() + "…";
}

export function canonicalUrl(input = "") {
  try {
    const url = new URL(input);
    url.hash = "";
    const drop = [
      "utm_source",
      "utm_medium",
      "utm_campaign",
      "utm_term",
      "utm_content",
      "spm_id_from",
      "vd_source",
      "share_source",
      "share_medium",
      "fbclid",
      "gclid",
      "ref",
    ];
    for (const key of drop) url.searchParams.delete(key);
    if (url.pathname.length > 1) url.pathname = url.pathname.replace(/\/+$/, "");
    return url.toString();
  } catch {
    return String(input).trim();
  }
}

export function hashId(input = "") {
  return crypto.createHash("sha1").update(String(input)).digest("hex").slice(0, 12);
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function round(value, digits = 1) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function nowISO() {
  return new Date().toISOString();
}

export function todayShanghai(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function weekdayShanghai(date = new Date()) {
  const name = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Shanghai",
    weekday: "short",
  }).format(date);
  return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(name);
}

export function daysAgoISO(days, date = new Date()) {
  return new Date(date.getTime() - days * 86400_000).toISOString();
}

export function isoFromUnix(seconds) {
  const n = Number(seconds);
  if (!Number.isFinite(n) || n <= 0) return null;
  return new Date(n * 1000).toISOString();
}

/**
 * 英文术语必须按词界命中，不能裸子串：裸 includes 时 "ai" 命中
 * available / trailer / daily，"rag" 命中 storage / dragon，
 * B 站/HN/微博的 AI 相关过滤和 relevance 打分全被污染（2026-12-13 实测：
 * 19 条 B 站候选 0 条被过滤，游戏 PV 靠 excerpt 里的英文词混入日报）。
 * 允许复数 s 与数字后缀（agents / GPT4 / Qwen3 仍算命中），
 * 中文术语无词界概念，保持子串。
 */
const AI_TERM_MATCHERS = AI_TERMS.map((term) => {
  if (!/^[\x00-\x7f]+$/.test(term)) return (haystack) => haystack.includes(term);
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`(?<![a-z])${escaped}(?:s|\\d+)?(?![a-z])`);
  return (haystack) => pattern.test(haystack);
});

export function isAIRelevant(...texts) {
  const haystack = texts.filter(Boolean).join(" ").toLowerCase();
  return AI_TERM_MATCHERS.some((match) => match(haystack));
}

export function matchedTerms(text = "") {
  const haystack = String(text ?? "").toLowerCase();
  return AI_TERMS.filter((_, index) => AI_TERM_MATCHERS[index](haystack));
}

/** YYYY-MM-DD 且是真实存在的日期（2026-02-30 / 2026-13-99 不算）。 */
export function isValidDateKey(value) {
  if (typeof value !== "string") return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

export function guessCategory(text = "", source = "") {
  if (source === "arxiv") return "研究论文";
  const t = text.toLowerCase();
  // 免费额度要抢在「开源项目」和「模型发布」前面：白送 API 的新闻，读者关心的是能不能白嫖。
  // 判定只用强信号词，所以不会被 "free and open source" 这类描述带偏。
  if (isFreebie(t)) return "免费资源";
  if (source === "github") return "开源项目";
  if (/芯片|gpu|算力|显存|数据中心|英伟达|nvidia|台积电|服务器|训练集群/.test(t)) return "硬件算力";
  if (/论文|研究|benchmark|评测|基准|实验|arxiv|sota|数据集/.test(t)) return "研究论文";
  if (/开源|github|仓库|权重|repo|star/.test(t)) return "开源项目";
  if (/发布|上线|推出|更新|版本|模型|release|launch|api/.test(t)) return "模型发布";
  if (/智能体|agent|mcp|model context protocol|copilot|agentic|autonomous|多智能体|工具调用|function calling/.test(t)) {
    return "智能体";
  }
  if (/教程|指南|实践|复盘|访谈|观点|如何|技巧|prompt/.test(t)) return "教程观点";
  if (/融资|收购|合作|政策|监管|裁员|财报|公司|市场/.test(t)) return "行业动态";
  return "产品应用";
}

export function normalizeTitle(title = "") {
  return String(title)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function titleSimilarity(a, b) {
  const na = normalizeTitle(a);
  const nb = normalizeTitle(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;
  if (na.includes(nb) || nb.includes(na)) {
    return Math.min(na.length, nb.length) / Math.max(na.length, nb.length);
  }
  const ta = new Set(na.split(" ").filter((x) => x.length > 1));
  const tb = new Set(nb.split(" ").filter((x) => x.length > 1));
  if (!ta.size || !tb.size) return 0;
  let hit = 0;
  for (const token of ta) if (tb.has(token)) hit += 1;
  return hit / Math.min(ta.size, tb.size);
}

export function dedupeItems(items) {
  const output = [];
  const urls = new Set();
  for (const item of items) {
    const url = canonicalUrl(item.url);
    if (!url || urls.has(url)) continue;
    const duplicate = output.find(
      (existing) =>
        titleSimilarity(existing.title, item.title) > 0.86 &&
        Math.abs(new Date(existing.publishedAt || 0).getTime() - new Date(item.publishedAt || 0).getTime()) < 86400_000 * 3,
    );
    if (duplicate) {
      if ((item.heat || 0) > (duplicate.heat || 0)) {
        Object.assign(duplicate, item);
      }
      continue;
    }
    urls.add(url);
    output.push({ ...item, url });
  }
  return output;
}

export function mapLimit(list, limit, fn) {
  const results = new Array(list.length);
  let cursor = 0;
  async function worker() {
    while (cursor < list.length) {
      const index = cursor++;
      results[index] = await fn(list[index], index);
    }
  }
  const workers = Array.from({ length: Math.min(limit, list.length) }, worker);
  return Promise.all(workers).then(() => results);
}

export function formatDateCN(date) {
  const d = new Date(`${date}T00:00:00+08:00`);
  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "short",
  }).format(d);
}
