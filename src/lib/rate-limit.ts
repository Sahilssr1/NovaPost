/**
 * Small in-memory fixed-window limiter (per process). Swap for Redis/Upstash when running multiple instances.
 *
 * Customers on mobile data often share one internet address with many others, so a limit per address (clientIp)
 * must be high. Put the tight limits on the email or the user instead.
 */
const buckets = new Map<string, { count: number; reset: number }>();
let cleaned = 0;

export function rateLimit(key: string, limit: number, windowMs: number): { ok: boolean; retryAfter: number } {
  const now = Date.now();
  // forget what has run out, so the list can't grow without end
  if (buckets.size > 2000 && now - cleaned > 60_000) {
    cleaned = now;
    for (const [k, v] of buckets) if (v.reset < now) buckets.delete(k);
  }
  const b = buckets.get(key);
  if (!b || b.reset < now) {
    buckets.set(key, { count: 1, reset: now + windowMs });
    return { ok: true, retryAfter: 0 };
  }
  b.count++;
  if (b.count > limit) return { ok: false, retryAfter: Math.ceil((b.reset - now) / 1000) };
  return { ok: true, retryAfter: 0 };
}

/** Takes one use back, e.g. when a sign-up was finished, so real customers don't use up a limit they share. */
export function giveBack(key: string) {
  const b = buckets.get(key);
  if (b && b.count > 0) b.count--;
}

export function clientIp(req: Request) {
  return req.headers.get("x-forwarded-for")?.split(",")[0].trim() || req.headers.get("x-real-ip") || "local";
}
