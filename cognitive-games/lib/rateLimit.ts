// Tiny in-memory token bucket. Fine for MVP; for multi-instance prod, swap in Redis.

type Bucket = { tokens: number; lastRefill: number };
const buckets = new Map<string, Bucket>();

export type RateLimitOpts = {
  key: string;
  capacity: number; // max tokens
  refillPerSec: number; // tokens per second
  cost?: number; // tokens to consume (default 1)
};

export function rateLimit({ key, capacity, refillPerSec, cost = 1 }: RateLimitOpts): {
  ok: boolean;
  retryAfterMs: number;
} {
  const now = Date.now();
  const b = buckets.get(key) ?? { tokens: capacity, lastRefill: now };
  const elapsedSec = (now - b.lastRefill) / 1000;
  b.tokens = Math.min(capacity, b.tokens + elapsedSec * refillPerSec);
  b.lastRefill = now;
  if (b.tokens >= cost) {
    b.tokens -= cost;
    buckets.set(key, b);
    return { ok: true, retryAfterMs: 0 };
  }
  const need = cost - b.tokens;
  const retryAfterMs = (need / refillPerSec) * 1000;
  buckets.set(key, b);
  return { ok: false, retryAfterMs };
}
