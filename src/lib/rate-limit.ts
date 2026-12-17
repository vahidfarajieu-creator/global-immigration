/**
 * Fixed-window rate limiter. In-process for now (single app instance on the VPS).
 * Phase 13 swaps the store for Redis so limits hold across multiple instances.
 */
const buckets = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(key: string, limit: number, windowMs: number, now = Date.now()): { allowed: boolean; retryAfterMs: number } {
  const b = buckets.get(key);
  if (!b || b.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    if (buckets.size > 50_000) for (const [k, v] of buckets) if (v.resetAt <= now) buckets.delete(k);
    return { allowed: true, retryAfterMs: 0 };
  }
  b.count += 1;
  return b.count <= limit ? { allowed: true, retryAfterMs: 0 } : { allowed: false, retryAfterMs: b.resetAt - now };
}

export function _resetRateLimits() {
  buckets.clear();
}
