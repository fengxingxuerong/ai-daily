const WINDOW_MS = 60_000;
const LIMIT = 6;
const hits = new Map<string, number[]>();

export function rateLimit(identity: string, now = Date.now()) {
  const recent = (hits.get(identity) || []).filter((time) => now - time < WINDOW_MS);
  if (recent.length >= LIMIT) {
    hits.set(identity, recent);
    return {
      allowed: false,
      retryAfter: Math.ceil((WINDOW_MS - (now - recent[0])) / 1000),
    };
  }

  recent.push(now);
  hits.set(identity, recent);
  if (hits.size > 500) {
    for (const [key, times] of hits) {
      if (!times.some((time) => now - time < WINDOW_MS)) hits.delete(key);
    }
  }
  return { allowed: true, retryAfter: 0 };
}
