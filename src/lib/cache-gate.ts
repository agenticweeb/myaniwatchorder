/**
 * Degraded-result cache gate (Batch 2).
 *
 * A generated watch order is only allowed the long 7-day Redis cache and the
 * 30-day "last verified" snapshot when it is fully verified: AI (or curated)
 * arrangement over a complete relation graph with adequate enrichment.
 * Anything degraded — AI-failed deterministic fallback, truncated/partial
 * graph, low image enrichment — gets a short self-healing TTL and must never
 * write or overwrite the snapshot, so a bad hour at AniList/AI cannot lock
 * in a degraded guide for a month.
 */

export const DEGRADED_TTL_SECONDS = 3600; // 1h, self-heals
export const VERIFIED_TTL_SECONDS = 604800; // 7d
export const SNAPSHOT_TTL_SECONDS = 2592000; // 30d

const DEGRADED_WARNING_PATTERNS: RegExp[] = [
  /deterministic (graph order|fallback)/i,
  /ai generation failed/i,
  /rate-limited graph expansion/i,
  /graph capped/i,
  /truncat/i,
  /partial (graph|guide|result)/i,
  /relation frontier/i,
  /depth limit/i,
  /node budget/i,
  /incomplete (graph|franchise)/i,
];

export interface CacheGateInput {
  /** Provider that produced the result, e.g. "deterministic-fallback". */
  provider?: string;
  /** Result warnings (graph truncation, AI failure, ...). */
  warnings?: string[];
  /** Fraction of entries with cover images, 0..1. Omit if unknown. */
  enrichmentRate?: number;
}

export interface CacheGateDecision {
  degraded: boolean;
  reasons: string[];
  /** Redis TTL for the preference-specific cache entry. */
  ttlSeconds: number;
  /** Whether this result may write/overwrite the 30-day snapshot. */
  writeSnapshot: boolean;
}

export function decideCacheGate(input: CacheGateInput): CacheGateDecision {
  const reasons: string[] = [];

  if (input.provider === "deterministic-fallback") {
    reasons.push("ai-failed-deterministic-fallback");
  }
  for (const warning of input.warnings ?? []) {
    if (DEGRADED_WARNING_PATTERNS.some((pattern) => pattern.test(warning))) {
      reasons.push(`warning:${warning.slice(0, 80)}`);
    }
  }
  if (
    typeof input.enrichmentRate === "number" &&
    Number.isFinite(input.enrichmentRate) &&
    input.enrichmentRate < 0.5
  ) {
    reasons.push("low-enrichment");
  }

  const degraded = reasons.length > 0;
  return {
    degraded,
    reasons,
    ttlSeconds: degraded ? DEGRADED_TTL_SECONDS : VERIFIED_TTL_SECONDS,
    writeSnapshot: !degraded,
  };
}

/** True when a result's totals must not be presented as complete counts. */
export function isDegradedResult(input: CacheGateInput): boolean {
  return decideCacheGate(input).degraded;
}
