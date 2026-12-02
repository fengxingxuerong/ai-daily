"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { LibraryItem } from "@/lib/types";

const STORAGE_KEY = "ai-daily-library-v1";

type HistoryEntry = { key: string; readAt: string };
type ReadingPreferences = { include: string; exclude: string; density: "compact" | "comfortable" };
type ReadingState = { bookmarks: string[]; read: string[]; history: HistoryEntry[]; preferences: ReadingPreferences };
type LibraryMode = "all" | "bookmarks" | "history";

type LibraryContextValue = {
  open: () => void;
  state: ReadingState;
  isBookmarked: (key: string) => boolean;
  isRead: (key: string) => boolean;
  markRead: (key: string) => void;
  toggleBookmark: (key: string) => void;
  setReadMany: (keys: string[], read: boolean) => void;
  setPreferences: (preferences: Partial<ReadingPreferences>) => void;
};

const defaultPreferences: ReadingPreferences = { include: "", exclude: "", density: "compact" };
const emptyState: ReadingState = { bookmarks: [], read: [], history: [], preferences: defaultPreferences };
const LibraryContext = createContext<LibraryContextValue | null>(null);

function stringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string").slice(0, 1000) : [];
}

function parseState(value: unknown): ReadingState | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Partial<ReadingState>;
  const history = Array.isArray(raw.history)
    ? raw.history
        .filter((item): item is HistoryEntry => Boolean(item && typeof item.key === "string" && typeof item.readAt === "string"))
        .slice(0, 500)
    : [];
  const preferences = raw.preferences;
  return { bookmarks: stringArray(raw.bookmarks), read: stringArray(raw.read), history, preferences: {
    include: typeof preferences?.include === "string" ? preferences.include.slice(0, 300) : "",
    exclude: typeof preferences?.exclude === "string" ? preferences.exclude.slice(0, 300) : "",
    density: preferences?.density === "comfortable" ? "comfortable" : "compact",
  } };
}

export function LibraryProvider({ items, children }: { items: LibraryItem[]; children: ReactNode }) {
  const [state, setState] = useState<ReadingState>(emptyState);
  const [hydrated, setHydrated] = useState(false);
  const [isOpen, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<LibraryMode>("all");
  const [storageUnavailable, setStorageUnavailable] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      setState(stored ? parseState(JSON.parse(stored)) || emptyState : emptyState);
    } catch {
      setState(emptyState);
      setStorageUnavailable(true);
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      setStorageUnavailable(true);
    }
  }, [hydrated, state]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setQuery("");
        setMode("all");
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const markRead = useCallback((key: string) => {
    setState((current) => ({
      ...current,
      read: current.read.includes(key) ? current.read : [key, ...current.read].slice(0, 1000),
      history: [{ key, readAt: new Date().toISOString() }, ...current.history.filter((entry) => entry.key !== key)].slice(0, 500),
    }));
  }, []);

  const toggleBookmark = useCallback((key: string) => {
    setState((current) => ({
      ...current,
      bookmarks: current.bookmarks.includes(key)
        ? current.bookmarks.filter((item) => item !== key)
        : [key, ...current.bookmarks].slice(0, 1000),
    }));
  }, []);

  const setReadMany = useCallback((keys: string[], read: boolean) => {
    const selected = new Set(keys);
    setState((current) => ({ ...current, read: read
      ? [...new Set([...keys, ...current.read])].slice(0, 1000)
      : current.read.filter((key) => !selected.has(key)) }));
  }, []);

  const setPreferences = useCallback((preferences: Partial<ReadingPreferences>) => {
    setState((current) => ({ ...current, preferences: { ...current.preferences, ...preferences } }));
  }, []);

  const value = useMemo<LibraryContextValue>(
    () => ({
      open: () => setOpen(true),
      state,
      isBookmarked: (key) => state.bookmarks.includes(key),
      isRead: (key) => state.read.includes(key),
      markRead,
      toggleBookmark,
      setReadMany,
      setPreferences,
    }),
    [markRead, state, toggleBookmark, setReadMany, setPreferences],
  );

  const itemMap = useMemo(() => new Map(items.map((item) => [item.key, item])), [items]);
  const results = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    let pool = items;
    if (mode === "bookmarks") pool = items.filter((item) => state.bookmarks.includes(item.key));
    if (mode === "history") {
      pool = state.history.map((entry) => itemMap.get(entry.key)).filter((item): item is LibraryItem => Boolean(item));
    }
    if (!normalized) return pool.slice(0, 80);
    return pool
      .filter((item) =>
        [item.title, item.summary, item.sourceName, item.category, item.editorNote, ...(item.tags || [])]
          .join(" ")
          .toLowerCase()
          .includes(normalized),
      )
      .slice(0, 80);
  }, [itemMap, items, mode, query, state.bookmarks, state.history]);

  const exportState = () => {
    const blob = new Blob([JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), ...state }, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `ai-daily-reading-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const importState = async (file: File) => {
    try {
      const parsed = parseState(JSON.parse(await file.text()));
      if (!parsed) throw new Error("invalid");
      setState(parsed);
      setMode("bookmarks");
    } catch {
      window.alert("导入失败：请选择本功能导出的 JSON 文件。");
    }
  };

  return (
    <LibraryContext.Provider value={value}>
      {children}
      <dialog
        ref={dialogRef}
        className="library-dialog"
        aria-label="搜索与阅读工具"
        onCancel={() => setOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) setOpen(false);
        }}
      >
        <div className="library-shell">
          <div className="library-search-row">
            <input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜索标题、摘要、来源或标签…"
              aria-label="搜索全部资讯"
              className="library-search"
            />
            <button type="button" className="library-close" onClick={() => setOpen(false)} aria-label="关闭搜索与阅读工具">
              关闭
            </button>
          </div>
          <div className="library-tabs" role="tablist" aria-label="阅读范围">
            {([
              ["all", "全部"],
              ["bookmarks", `收藏 ${state.bookmarks.length}`],
              ["history", `历史 ${state.history.length}`],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={mode === key}
                className="chip"
                data-active={mode === key}
                onClick={() => setMode(key)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="library-results" aria-live="polite">
            {results.map((item) => (
              <div key={item.key} className="library-result">
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-w-0 flex-1"
                  onClick={() => markRead(item.key)}
                >
                  <span className="mono text-[9px] text-[var(--dim)]">{item.date} · {item.sourceName}</span>
                  <span className="mt-1 block text-[13px] font-semibold leading-5 text-[var(--text)]">{item.title}</span>
                  <span className="mt-1 line-clamp-2 block text-[11px] leading-5 text-[var(--muted)]">{item.summary}</span>
                </a>
                <button
                  type="button"
                  className="library-bookmark"
                  aria-label={state.bookmarks.includes(item.key) ? `取消收藏：${item.title}` : `收藏：${item.title}`}
                  aria-pressed={state.bookmarks.includes(item.key)}
                  onClick={() => toggleBookmark(item.key)}
                >
                  {state.bookmarks.includes(item.key) ? "已收藏" : "收藏"}
                </button>
              </div>
            ))}
            {!results.length ? <p className="py-12 text-center text-sm text-[var(--muted)]">没有匹配的资讯。</p> : null}
          </div>
          <div className="library-footer">
            <span className="text-[11px] text-[var(--muted)]">{storageUnavailable ? "浏览器未允许本地保存，可导出备份" : "阅读记录与偏好只保存在当前浏览器"}</span>
            <div className="flex gap-2">
              <button type="button" className="chip" onClick={() => fileRef.current?.click()}>导入</button>
              <button type="button" className="chip" onClick={exportState}>导出</button>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void importState(file);
                event.target.value = "";
              }}
            />
          </div>
        </div>
      </dialog>
    </LibraryContext.Provider>
  );
}

export function useLibrary() {
  const context = useContext(LibraryContext);
  if (!context) throw new Error("useLibrary 必须在 LibraryProvider 内使用");
  return context;
}

export function LibraryTrigger() {
  const { open, state } = useLibrary();
  return (
    <button type="button" className="library-trigger" onClick={open} aria-label={`搜索，⌘K，收藏 ${state.bookmarks.length} 条`}>
      <span>搜索</span>
      <span className="mono text-[9px] text-[var(--dim)]">⌘K</span>
      {state.bookmarks.length ? <span className="library-count">{state.bookmarks.length}</span> : null}
    </button>
  );
}
