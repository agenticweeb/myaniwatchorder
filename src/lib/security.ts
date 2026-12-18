import crypto from "crypto";
import { NextRequest } from "next/server";
import { redis } from "@/lib/redis";

/**
 * Timing-safe Bearer token check for Vercel Cron endpoints.
 * Always fails closed if CRON_SECRET is missing or empty.
 */
export function verifyCronAuth(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 8) return false;
  const auth = request.headers.get("authorization");
  if (!auth) return false;
  const expected = `Bearer ${secret}`;
  const a = Buffer.from(auth);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/** Prefer edge-verified IP headers before falling back to x-forwarded-for. */
export function getClientIp(req: NextRequest | Request): string {
  const cfIp = req.headers.get("cf-connecting-ip");
  if (cfIp) return cfIp.trim();
  const realIp = req.headers.get("x-real-ip");
  if (realIp) return realIp.trim();
  const vercelIp = req.headers.get("x-vercel-forwarded-for");
  if (vercelIp) return vercelIp.split(",")[0].trim();
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  return "127.0.0.1";
}

const memBuckets = new Map<string, { count: number; resetAt: number }>();

/** Sliding-window IP rate limiter backed by Redis with bounded memory fallback. */
export async function checkApiRateLimit(
  bucketKey: string,
  maxRequests: number,
  windowSeconds: number
): Promise<boolean> {
  try {
    const key = `rl:${bucketKey}`;
    const count = await redis.incr(key);
    if (count === 1) {
      await redis.expire(key, windowSeconds);
    }
    return count <= maxRequests;
  } catch {
    // Fallback if Redis is temporarily unavailable
    const now = Date.now();
    if (memBuckets.size > 5000) memBuckets.clear();
    const rec = memBuckets.get(bucketKey);
    if (!rec || now > rec.resetAt) {
      memBuckets.set(bucketKey, { count: 1, resetAt: now + windowSeconds * 1000 });
      return true;
    }
    if (rec.count >= maxRequests) return false;
    rec.count += 1;
    return true;
  }
}
