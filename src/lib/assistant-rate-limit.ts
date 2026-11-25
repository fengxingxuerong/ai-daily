const WINDOW_MS = 60_000;
const LIMIT = 6;
const REFRESH_WINDOW_MS = 10 * 60_000;
const REFRESH_LIMIT = 1;
const hits = new Map<string, number[]>();
const refreshHits = new Map<string, number[]>();

export type RateLimitResult = { allowed: boolean; retryAfter: number; unavailable?: boolean };
type DurableConfig = { url: string; token: string };
type LimitRule = { key: string; windowSeconds: number; limit: number };

const RATE_LIMIT_SCRIPT = `
local current = redis.call('INCR', KEYS[1])
if current == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
local ttl = redis.call('TTL', KEYS[1])
return {current, ttl}
`;

function durableConfig(): DurableConfig | null {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || "";
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || "";
  if (!url && !token) return null;
  if (!url || !token) throw new Error("持久化限流配置不完整");
  return { url: url.replace(/\/+$/, ""), token };
}

function unavailable(): RateLimitResult {
  return { allowed: false, retryAfter: 30, unavailable: true };
}

function identityKey(value: string) {
  return value.trim().slice(0, 128) || "local";
}

export async function redisRateLimit(
  config: DurableConfig,
  rule: LimitRule,
  fetchImpl: typeof fetch = fetch,
): Promise<RateLimitResult> {
  const response = await fetchImpl(`${config.url}/`, {
    method: "POST",
    headers: { authorization: `Bearer ${config.token}`, "content-type": "application/json" },
    body: JSON.stringify(["EVAL", RATE_LIMIT_SCRIPT, "1", rule.key, String(rule.windowSeconds), String(rule.limit)]),
    cache: "no-store",
    signal: AbortSignal.timeout(2_000),
  });
  if (!response.ok) throw new Error(`Redis HTTP ${response.status}`);
  const data = (await response.json()) as { result?: unknown };
  const result = data.result;
  if (!Array.isArray(result) || typeof result[0] !== "number" || typeof result[1] !== "number" || !Number.isFinite(result[0]) || !Number.isFinite(result[1])) {
    throw new Error("Redis 返回了无效的限流结果");
  }
  const count = Number(result[0]);
  const ttl = Math.max(1, Number(result[1]));
  return count > rule.limit ? { allowed: false, retryAfter: ttl } : { allowed: true, retryAfter: 0 };
}

async function enforceDurable(rule: LimitRule, memoryLimit: () => RateLimitResult): Promise<RateLimitResult> {
  let config: DurableConfig | null;
  try {
    config = durableConfig();
  } catch {
    return unavailable();
  }
  if (!config) return process.env.VERCEL === "1" ? unavailable() : memoryLimit();
  try {
    return await redisRateLimit(config, rule);
  } catch {
    return unavailable();
  }
}

export async function rateLimitAsync(identity: string): Promise<RateLimitResult> {
  const key = identityKey(identity);
  return enforceDurable(
    { key: `ai-daily:assistant:chat:${key}`, windowSeconds: WINDOW_MS / 1000, limit: LIMIT },
    () => rateLimit(key),
  );
}

export async function refreshRateLimitAsync(identity: string): Promise<RateLimitResult> {
  const key = identityKey(identity);
  return enforceDurable(
    { key: `ai-daily:assistant:refresh:${key}`, windowSeconds: REFRESH_WINDOW_MS / 1000, limit: REFRESH_LIMIT },
    () => refreshRateLimit(key),
  );
}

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

export function refreshRateLimit(identity: string, now = Date.now()) {
  const recent = (refreshHits.get(identity) || []).filter((time) => now - time < REFRESH_WINDOW_MS);
  if (recent.length >= REFRESH_LIMIT) {
    refreshHits.set(identity, recent);
    return {
      allowed: false,
      retryAfter: Math.ceil((REFRESH_WINDOW_MS - (now - recent[0])) / 1000),
    };
  }

  recent.push(now);
  refreshHits.set(identity, recent);
  return { allowed: true, retryAfter: 0 };
}
