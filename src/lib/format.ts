export function formatDateCN(date: string, withWeekday = true) {
  const value = new Date(`${date}T00:00:00+08:00`);
  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "long",
    day: "numeric",
    ...(withWeekday ? { weekday: "short" } : {}),
  }).format(value);
}

export function formatMonthCN(month: string) {
  const [year, m] = month.split("-");
  return `${year} 年 ${Number(m)} 月`;
}

export function formatShort(date: string) {
  return date.slice(5).replace("-", ".");
}

export function monthOf(date: string) {
  return date.slice(0, 7);
}

export function formatTime(iso: string | null) {
  if (!iso) return "";
  try {
    return new Intl.DateTimeFormat("zh-CN", {
      timeZone: "Asia/Shanghai",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

export function formatDateTime(iso: string | null) {
  if (!iso) return "尚未运行";
  try {
    return new Intl.DateTimeFormat("zh-CN", {
      timeZone: "Asia/Shanghai",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function compactNumber(value: number) {
  if (!Number.isFinite(value)) return "0";
  if (value >= 100_000_000) return `${(value / 100_000_000).toFixed(1)} 亿`;
  if (value >= 10_000) return `${(value / 10_000).toFixed(1)} 万`;
  return String(value);
}

export function formatPrice(price: number) {
  if (price === 0) return "免费";
  if (price < 0.1) return `$${price.toFixed(2)}`;
  if (price < 1) return `$${price.toFixed(2)}`;
  return `$${price % 1 === 0 ? price.toFixed(0) : price.toFixed(2)}`;
}

export function formatContext(tokens: number) {
  if (tokens >= 1_000_000) return `${tokens / 1_000_000}M`;
  if (tokens >= 1_000) return `${Math.round(tokens / 1_000)}K`;
  return String(tokens);
}

export function issueNumber(reportCount: number) {
  return String(Math.max(1, reportCount)).padStart(3, "0");
}
