/**
 * Build-phase budgets (PR #16 preview fix).
 *
 * Prerendering 37 franchise pages ran the full AniList BFS + AI provider
 * chain per slug with no deadline: AniList 429s from the build IP (Retry-
 * After waits up to 15s, x3 retries, compounding across the BFS) plus dead
 * AI providers (~16s per page exhausting the chain) pushed pages past
 * Next's 60s static-generation budget and failed the whole build.
 *
 * During `next build` the pipeline therefore runs in a reduced mode:
 * AI generation is skipped (deterministic/curated order, marked degraded
 * so ISR revalidation enriches at runtime), AniList retries are capped,
 * and each page races a hard deadline, falling back to curated/shell.
 * Runtime behavior is unchanged.
 */

export function isBuildPhase(
  env: Record<string, string | undefined> = process.env,
): boolean {
  return env.NEXT_PHASE === "phase-production-build";
}

/** Per-page prerender budget; well under Next's 60s page timeout. */
export const BUILD_PAGE_DEADLINE_MS = 25_000;

/** Build-phase AniList retry policy: at most 1 retry, wait capped at 2s. */
export const BUILD_MAX_RETRIES = 1;
export const BUILD_MAX_RETRY_WAIT_MS = 2_000;

export class DeadlineExceededError extends Error {
  constructor(ms: number) {
    super(`Deadline exceeded after ${ms}ms`);
    this.name = "DeadlineExceededError";
  }
}

/**
 * Race a promise against a deadline. On timeout rejects with
 * DeadlineExceededError; the underlying work is abandoned (callers must
 * treat its eventual result as disposable — degraded cache writes only).
 */
export async function withDeadline<T>(
  work: Promise<T>,
  ms: number,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      work,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new DeadlineExceededError(ms)), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Consecutive-deadline circuit for build prerender: if generation keeps
 * timing out (AniList 429 storm from the build IP), remaining pages skip
 * generation immediately and render curated/shell instead of each eating
 * the full deadline sequentially (37 pages x 25s would blow CI limits).
 * A success resets the count — transient slowness doesn't trip it.
 */
export class BuildFailureCircuit {
  private consecutiveFailures = 0;
  private readonly threshold: number;
  constructor(threshold = 3) {
    this.threshold = threshold;
  }

  get exhausted(): boolean {
    return this.consecutiveFailures >= this.threshold;
  }

  recordFailure(): void {
    this.consecutiveFailures += 1;
  }

  recordSuccess(): void {
    this.consecutiveFailures = 0;
  }
}

export const buildFailureCircuit = new BuildFailureCircuit(3);
