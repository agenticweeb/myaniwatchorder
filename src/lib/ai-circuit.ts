/**
 * AI provider circuit breaker (PR #16 preview fix).
 *
 * Dead providers (invalid API key, retired model, unresolvable endpoint)
 * were retried on every generation call, each burning seconds before the
 * deterministic fallback. A provider that fails with a permanent
 * config/auth/model/DNS error is disabled for the process lifetime;
 * transient failures (timeouts, 429, 5xx) never disable a provider.
 * Pure + injectable so the policy is unit-testable without the AI SDK.
 */

const PERMANENT_PATTERNS: RegExp[] = [
  /invalid api key/i,
  /incorrect api key/i,
  /unauthorized/i,
  /authentication/i,
  /\b401\b/,
  /\b403\b/,
  /model.*(not found|retired|deprecated|unavailable|does not exist)/i,
  /no such model/i,
  /stealth .* testing period/i, // retired OpenRouter stealth model notice
  /ENOTFOUND/i,
  /getaddrinfo/i,
  /EAI_AGAIN/i,
];

export function isPermanentProviderError(message: string): boolean {
  if (!message) return false;
  // Timeouts/aborts are transient even if the text mentions other codes.
  if (/timeout|timed out|aborted/i.test(message)) return false;
  return PERMANENT_PATTERNS.some((pattern) => pattern.test(message));
}

export class ProviderCircuitBreaker {
  private disabled = new Set<string>();
  private cooldownUntil = new Map<string, number>();

  isDisabled(name: string, now: number = Date.now()): boolean {
    if (this.disabled.has(name)) return true;
    return (this.cooldownUntil.get(name) ?? 0) > now;
  }

  /** Record a failure; returns true if the provider is now disabled.
   *  429/rate-limit: cooldown (Retry-After seconds if present, else 60s),
   *  never permanent. 401/403/404-model: permanent for process lifetime. */
  recordFailure(name: string, message: string, now: number = Date.now()): boolean {
    if (/\b429\b|rate.?limit|quota/i.test(message)) {
      const retry = message.match(/retry[- ]after[:\s]+(\d+)/i);
      const waitMs = retry ? Number(retry[1]) * 1000 : 60_000;
      this.cooldownUntil.set(name, now + Math.min(waitMs, 3_600_000));
      return false;
    }
    if (isPermanentProviderError(message)) {
      this.disabled.add(name);
      return true;
    }
    return this.disabled.has(name);
  }

  reset(): void {
    this.disabled.clear();
    this.cooldownUntil.clear();
  }
}

/** Process-lifetime breaker shared by all generation calls. */
export const aiCircuitBreaker = new ProviderCircuitBreaker();

/** Total wall-clock budget for the whole provider chain per call. */
export const AI_CHAIN_BUDGET_MS = 20_000;
