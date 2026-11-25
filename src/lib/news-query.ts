import type { LibraryItem } from "./types";

export type NewsQuery = {
  q?: string;
  source?: string;
  category?: string;
  days?: number;
  limit?: number;
  now?: number;
};

export function filterLibraryItems(items: LibraryItem[], query: NewsQuery = {}): LibraryItem[] {
  const normalized = String(query.q || "").trim().toLowerCase();
  const now = query.now ?? Date.now();
  const cutoff = query.days ? new Date(now - (query.days - 1) * 86_400_000).toISOString().slice(0, 10) : null;
  const limit = Math.min(200, Math.max(1, Math.trunc(query.limit || 50)));
  return items
    .filter((item) => !cutoff || item.date >= cutoff)
    .filter((item) => !query.source || item.source === query.source || item.sourceName === query.source)
    .filter((item) => !query.category || item.category === query.category)
    .filter((item) => {
      if (!normalized) return true;
      return [item.title, item.summary, item.sourceName, item.category, item.editorNote, ...(item.tags || [])]
        .join(" ")
        .toLowerCase()
        .includes(normalized);
    })
    .slice(0, limit);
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
