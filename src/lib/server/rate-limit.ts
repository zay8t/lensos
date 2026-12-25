export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

interface Bucket {
  count: number;
  resetAt: number;
}

const globalForLimiter = globalThis as unknown as {
  lensosRateBuckets: Map<string, Bucket> | undefined;
};

const buckets = globalForLimiter.lensosRateBuckets ?? new Map<string, Bucket>();
if (process.env.NODE_ENV !== "production") {
  globalForLimiter.lensosRateBuckets = buckets;
}

/**
 * Lightweight fixed-window rate limiter suitable for single-instance Node.js deployments.
 * NOTE: For multi-replica horizontal scaling in production, swap the backing Map for Redis
 * (documented in docs/DEPLOYMENT.md).
 */
export function checkRateLimit(
  bucketKey: string,
  limit: number,
  windowMs: number,
): RateLimitResult {
  const now = Date.now();

  // Opportunistic cleanup to keep memory bounded.
  if (buckets.size > 5000) {
    for (const [k, b] of buckets.entries()) {
      if (b.resetAt <= now) buckets.delete(k);
    }
  }

  const existing = buckets.get(bucketKey);
  if (!existing || existing.resetAt <= now) {
    const resetAt = now + windowMs;
    buckets.set(bucketKey, { count: 1, resetAt });
    return { allowed: true, remaining: Math.max(0, limit - 1), resetAt };
  }

  existing.count += 1;
  buckets.set(bucketKey, existing);
  return {
    allowed: existing.count <= limit,
    remaining: Math.max(0, limit - existing.count),
    resetAt: existing.resetAt,
  };
}

export function rateLimitHeaders(result: RateLimitResult, limit: number): HeadersInit {
  return {
    "X-RateLimit-Limit": String(limit),
    "X-RateLimit-Remaining": String(result.remaining),
    "X-RateLimit-Reset": String(Math.ceil(result.resetAt / 1000)),
  };
}
