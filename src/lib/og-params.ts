import { createHash } from "node:crypto";

/**
 * Validation + cache-key derivation for /api/og query params.
 * The endpoint is unauthenticated, so every param is bounded and the
 * numeric stats must actually be numbers — otherwise anyone can mint a
 * branded card with arbitrary text in the stats row.
 */

export interface OgParams {
  franchise: string;
  entries: string;
  hours: string;
  tier: string;
  cover: string | null;
}

const ALLOWED_COVER_HOSTS = new Set([
  "s4.anilist.co",
  "cdn.myanimelist.net",
  "media.kitsu.app",
]);

const MAX_ENTRIES = 999;
const MAX_HOURS = 9999;

function cleanText(raw: string | null, fallback: string, maxLength: number): string {
  const cleaned = (raw ?? "")
    // Strip control characters; JSX escaping handles the rest.
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
  return cleaned || fallback;
}

/** Bounded non-negative integer string, or null when absent/invalid/zero. */
export function boundedCount(raw: string | null, max: number): string | null {
  if (raw === null) return null;
  const trimmed = raw.trim();
  if (!/^\d{1,7}$/.test(trimmed)) return null;
  const value = Number.parseInt(trimmed, 10);
  if (!Number.isFinite(value) || value <= 0 || value > max) return null;
  return String(value);
}

export function sanitizeCoverUrl(raw: string | null): string | null {
  if (!raw) return null;
  if (raw.startsWith("/") && !raw.startsWith("//")) return raw;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "https:" && ALLOWED_COVER_HOSTS.has(parsed.hostname)) {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

export function parseOgParams(searchParams: URLSearchParams): OgParams {
  const entries = boundedCount(searchParams.get("entries"), MAX_ENTRIES);
  const hours = boundedCount(searchParams.get("hours"), MAX_HOURS);
  return {
    franchise: cleanText(searchParams.get("franchise"), "Anime", 80),
    entries: entries ?? "—",
    hours: hours ? `${hours}h` : "—",
    tier: cleanText(searchParams.get("tier"), "Essential", 24),
    cover: sanitizeCoverUrl(searchParams.get("cover")),
  };
}

/**
 * Cache key from the *validated* params, hashed in full. The previous key
 * truncated a base64 query string at 180 chars, so long param strings that
 * differed only near the end collided and could serve the wrong image.
 */
export function ogCacheKey(params: OgParams): string {
  const canonical = [
    params.franchise,
    params.entries,
    params.hours,
    params.tier,
    params.cover ?? "",
  ].join("\u0000");
  return `og:${createHash("sha256").update(canonical).digest("hex")}`;
}
