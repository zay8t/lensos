import { prisma } from "./db";
import { checkRateLimit, type RateLimitResult } from "./rate-limit";
import { sha256Hex } from "./security";

/**
 * Fixed-window limiter stored in PostgreSQL, so the limit holds across all server
 * instances (Vercel runs many). Used for sign-in, sign-up and domain checks; the busy
 * public widget endpoint keeps the per-instance limiter to avoid a write per view.
 */
export async function checkSharedRateLimit(
  bucketKey: string,
  limit: number,
  windowMs: number,
): Promise<RateLimitResult> {
  const now = new Date();
  const resetAt = new Date(now.getTime() + windowMs);
  try {
    const [row] = await prisma.$queryRaw<{ count: number; resetAt: Date }[]>`
      INSERT INTO "RateLimit" ("key", "count", "resetAt")
      VALUES (${sha256Hex(bucketKey)}, 1, ${resetAt})
      ON CONFLICT ("key") DO UPDATE SET
        "count" = CASE WHEN "RateLimit"."resetAt" <= ${now} THEN 1 ELSE "RateLimit"."count" + 1 END,
        "resetAt" = CASE WHEN "RateLimit"."resetAt" <= ${now} THEN ${resetAt} ELSE "RateLimit"."resetAt" END
      RETURNING "count", "resetAt"
    `;
    if (Math.random() < 0.02) {
      await prisma.rateLimit.deleteMany({ where: { resetAt: { lte: now } } });
    }
    return {
      allowed: row!.count <= limit,
      remaining: Math.max(0, limit - row!.count),
      resetAt: row!.resetAt.getTime(),
    };
  } catch (error) {
    console.error("Shared rate limit unavailable, using this instance only:", error);
    return checkRateLimit(bucketKey, limit, windowMs);
  }
}
