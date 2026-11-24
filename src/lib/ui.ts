import type { Category, SourceKey } from "./types";

export const categoryClass: Record<Category, string> = {
  模型发布: "cat-model",
  产品应用: "cat-product",
  开源项目: "cat-opensource",
  研究论文: "cat-paper",
  行业动态: "cat-industry",
  教程观点: "cat-guide",
  硬件算力: "cat-hardware",
  智能体: "cat-agent",
  免费资源: "cat-free",
};

export const categoryColor: Record<Category, string> = {
  模型发布: "#d9ff43",
  产品应用: "#9b8cff",
  开源项目: "#59e3c4",
  研究论文: "#7cc4ff",
  行业动态: "#ffb86b",
  教程观点: "#f0a6ff",
  硬件算力: "#ff7a68",
  智能体: "#ff8a5c",
  免费资源: "#b7dd2b",
};

export const sourceMeta: Record<SourceKey, { mark: string; color: string; label: string }> = {
  bilibili: { mark: "B", color: "#fb7299", label: "B 站" },
  hackernews: { mark: "Y", color: "#ff8a3d", label: "Hacker News" },
  arxiv: { mark: "α", color: "#e26a6a", label: "arXiv" },
  github: { mark: "GH", color: "#c9d1d9", label: "GitHub" },
  weibo: { mark: "微", color: "#ff8200", label: "微博" },
  zhihu: { mark: "知", color: "#4c9aff", label: "知乎" },
  x: { mark: "X", color: "#e7e9ea", label: "X" },
  rss: { mark: "R", color: "#9b8cff", label: "媒体" },
};

export const vendorColor: Record<string, string> = {
  Anthropic: "#d4a27f",
  OpenAI: "#74d4a8",
  Google: "#7cc4ff",
  阿里云: "#9b8cff",
  DeepSeek: "#5b8cff",
  月之暗面: "#f0a6ff",
  xAI: "#e7e9ea",
  "智谱 AI": "#59e3c4",
  "Mistral AI": "#ffb86b",
};

export function vendorTint(vendor: string) {
  return vendorColor[vendor] ?? "#d9ff43";
}

export const sourceLabel = (source: SourceKey) => sourceMeta[source]?.label ?? "其他";
