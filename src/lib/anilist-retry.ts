/**
 * Retry/backoff decisions for AniList requests.
 *
 * Replaces the old global Redis cooldown in relation-graph.ts, which
 * self-poisoned: a 429 set a shared 20s cooldown, the retry loop slept,
 * then immediately threw on its own cooldown — so retries never retried
 * and one franchise's rate limit blocked every other franchise.
 * Backoff is now per-request and honors Retry-After when AniList sends it.
 */

export interface RetryDecision {
  /** Milliseconds to wait before the next attempt, or null to give up. */
  delayMs: number | null;
}

const MAX_RETRY_AFTER_MS = 15_000;
const MAX_BACKOFF_MS = 7_000;
// Build prerender (37 pages from one IP) must not compound 15s Retry-After
// waits across the BFS — see src/lib/build-phase.ts.
const BUILD_MAX_RETRIES = 1;
const BUILD_MAX_WAIT_MS = 2_000;

/** Parse a Retry-After header (delta-seconds or HTTP-date) to milliseconds. */
export function parseRetryAfterMs(
  header: string | null | undefined,
  now: number = Date.now(),
): number | null {
  if (!header) return null;
  const trimmed = header.trim();
  if (/^\d+$/.test(trimmed)) {
    return Math.min(Number.parseInt(trimmed, 10) * 1000, MAX_RETRY_AFTER_MS);
  }
  const dateMs = Date.parse(trimmed);
  if (Number.isFinite(dateMs)) {
    return Math.max(0, Math.min(dateMs - now, MAX_RETRY_AFTER_MS));
  }
  return null;
}

export function retryDelayMs(options: {
  status: number;
  attempt: number;
  retries: number;
  retryAfterHeader?: string | null;
  /** Injectable for tests; defaults to Math.random. */
  random?: () => number;
  now?: number;
  /** Build prerender: max 1 retry, wait capped at 2s (runtime unchanged). */
  buildPhase?: boolean;
}): RetryDecision {
  const { status, attempt } = options;
  const retries = options.buildPhase
    ? Math.min(options.retries, BUILD_MAX_RETRIES)
    : options.retries;
  if (attempt >= retries) return { delayMs: null };
  const cap = (ms: number) =>
    options.buildPhase ? Math.min(ms, BUILD_MAX_WAIT_MS) : ms;

  if (status === 429) {
    const retryAfter = parseRetryAfterMs(options.retryAfterHeader, options.now);
    if (retryAfter !== null) return { delayMs: cap(retryAfter) };
    const random = options.random ?? Math.random;
    const backoff = 800 + Math.pow(2, attempt) * 600 + random() * 400;
    return { delayMs: cap(Math.min(backoff, MAX_BACKOFF_MS)) };
  }

  if (status >= 500) {
    return { delayMs: cap(400 * (attempt + 1)) };
  }

  // 4xx other than 429 (403 outage, 400, ...) is not retryable.
  return { delayMs: null };
}
