type Bucket = {
  failedAt: number[];
  lockedUntil?: number;
};

const store =
  (globalThis as unknown as { crmRateLimits?: Map<string, Bucket> }).crmRateLimits ??
  new Map<string, Bucket>();
(globalThis as unknown as { crmRateLimits?: Map<string, Bucket> }).crmRateLimits =
  store;

export type RateLimitOptions = {
  maxAttempts: number;
  windowMs: number;
  lockMs: number;
};

export type RateLimitResult =
  | { ok: true }
  | { ok: false; retryAfterSec: number };

function prune(bucket: Bucket, now: number, windowMs: number) {
  bucket.failedAt = bucket.failedAt.filter((at) => now - at < windowMs);
  if (bucket.lockedUntil && bucket.lockedUntil <= now) {
    bucket.lockedUntil = undefined;
    bucket.failedAt = [];
  }
  return bucket;
}

export function peekRateLimit(
  key: string,
  options: RateLimitOptions,
): RateLimitResult {
  const now = Date.now();
  const bucket = prune(store.get(key) ?? { failedAt: [] }, now, options.windowMs);
  store.set(key, bucket);
  if (bucket.lockedUntil && bucket.lockedUntil > now) {
    return {
      ok: false,
      retryAfterSec: Math.ceil((bucket.lockedUntil - now) / 1000),
    };
  }
  return { ok: true };
}

export function recordRateLimitFailure(
  key: string,
  options: RateLimitOptions,
): RateLimitResult {
  const now = Date.now();
  const bucket = prune(store.get(key) ?? { failedAt: [] }, now, options.windowMs);
  bucket.failedAt.push(now);
  if (bucket.failedAt.length >= options.maxAttempts) {
    bucket.lockedUntil = now + options.lockMs;
  }
  store.set(key, bucket);
  if (bucket.lockedUntil && bucket.lockedUntil > now) {
    return {
      ok: false,
      retryAfterSec: Math.ceil((bucket.lockedUntil - now) / 1000),
    };
  }
  return { ok: true };
}

export function clearRateLimit(key: string) {
  store.delete(key);
}

export const LOGIN_RATE_LIMIT: RateLimitOptions = {
  maxAttempts: 8,
  windowMs: 10 * 60 * 1000,
  lockMs: 15 * 60 * 1000,
};

export const PIN_RATE_LIMIT: RateLimitOptions = {
  maxAttempts: 5,
  windowMs: 5 * 60 * 1000,
  lockMs: 60 * 1000,
};
