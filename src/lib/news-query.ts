import type { LibraryItem } from "./types";

export type NewsQuery = {
  q?: string;
  source?: string;
  category?: string;
  days?: number;
  limit?: number;
  offset?: number;
  include?: string;
  exclude?: string;
  sort?: "newest" | "importance";
  now?: number;
};

export function keywordList(value = ""): string[] {
  return [...new Set(value.split(/[,，\n]+/).map((word) => word.trim().toLowerCase()).filter(Boolean))].slice(0, 20);
}

export function queryLibraryItems(items: LibraryItem[], query: NewsQuery = {}) {
  const normalized = String(query.q || "").trim().toLowerCase();
  const included = keywordList(query.include);
  const excluded = keywordList(query.exclude);
  const now = query.now ?? Date.now();
  const cutoff = query.days ? new Date(now + 8 * 3_600_000 - (query.days - 1) * 86_400_000).toISOString().slice(0, 10) : null;
  const limit = Math.min(200, Math.max(1, Math.trunc(query.limit || 50)));
  const offset = Math.max(0, Math.trunc(query.offset || 0));
  const matched = items
    .filter((item) => !cutoff || item.date >= cutoff)
    .filter((item) => !query.source || item.source === query.source || item.sourceName === query.source)
    .filter((item) => !query.category || item.category === query.category)
    .filter((item) => {
      const text = [item.title, item.originalTitle, item.summary, item.sourceName, item.category, item.editorNote, ...(item.tags || [])]
        .join(" ")
        .toLowerCase();
      return (!normalized || text.includes(normalized))
        && (!included.length || included.some((word) => text.includes(word)))
        && !excluded.some((word) => text.includes(word));
    })
    .sort((a, b) => query.sort === "importance"
      ? b.importance - a.importance || b.date.localeCompare(a.date) || a.key.localeCompare(b.key)
      : b.date.localeCompare(a.date) || (b.publishedAt || "").localeCompare(a.publishedAt || "") || b.importance - a.importance || a.key.localeCompare(b.key));
  const page = matched.slice(offset, offset + limit);
  const hasMore = offset + page.length < matched.length;
  return { total: matched.length, count: page.length, offset, limit, hasMore, nextOffset: hasMore ? offset + page.length : null, items: page };
}

export function filterLibraryItems(items: LibraryItem[], query: NewsQuery = {}): LibraryItem[] {
  return queryLibraryItems(items, query).items;
}

export function parseNewsQuery(params: URLSearchParams): NewsQuery | null {
  const limit = integerParam(params.get("limit"), 50, 1, 200);
  const days = integerParam(params.get("days"), 0, 0, 30);
  const offset = integerParam(params.get("offset"), 0, 0, 100_000);
  const sort = params.get("sort") || "newest";
  if (limit === null || days === null || offset === null || !["newest", "importance"].includes(sort)) return null;
  return {
    q: textParam(params.get("q"), 100), source: textParam(params.get("source"), 80),
    category: textParam(params.get("category"), 80), include: textParam(params.get("include"), 300),
    exclude: textParam(params.get("exclude"), 300), limit, days, offset, sort: sort as NewsQuery["sort"],
  };
}

export function getNewsFacets(items: LibraryItem[]) {
  const count = (values: string[]) => [...values.reduce((map, value) => map.set(value, (map.get(value) || 0) + 1), new Map<string, number>())]
    .map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "zh-CN"));
  return { categories: count(items.map((item) => item.category)), sources: count(items.map((item) => item.sourceName)), tags: count(items.flatMap((item) => item.tags)) };
}

export function integerParam(value: string | null, fallback: number, min: number, max: number) {
  if (!value) return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed)) return null;
  return Math.min(max, Math.max(min, parsed));
}

export function textParam(value: string | null, maxLength: number) {
  if (!value) return "";
  return value.trim().slice(0, maxLength);
}
