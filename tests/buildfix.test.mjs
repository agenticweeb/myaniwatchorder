import { test } from "node:test";
import assert from "node:assert/strict";
import { retryDelayMs } from "../src/lib/anilist-retry.ts";
import {
  isBuildPhase,
  withDeadline,
  DeadlineExceededError,
  BuildFailureCircuit,
} from "../src/lib/build-phase.ts";
import {
  ProviderCircuitBreaker,
  isPermanentProviderError,
} from "../src/lib/ai-circuit.ts";

// --- AniList retry policy: build vs runtime ---

test("runtime 429 honors Retry-After up to 15s, 3 retries", () => {
  const d = retryDelayMs({ status: 429, attempt: 0, retries: 3, retryAfterHeader: "15" });
  assert.equal(d.delayMs, 15000);
  assert.notEqual(retryDelayMs({ status: 429, attempt: 2, retries: 3 }).delayMs, null);
  assert.equal(retryDelayMs({ status: 429, attempt: 3, retries: 3 }).delayMs, null);
});

test("build 429 caps wait at 2s and allows only 1 retry", () => {
  const d = retryDelayMs({ status: 429, attempt: 0, retries: 3, retryAfterHeader: "15", buildPhase: true });
  assert.equal(d.delayMs, 2000);
  assert.equal(
    retryDelayMs({ status: 429, attempt: 1, retries: 3, retryAfterHeader: "15", buildPhase: true }).delayMs,
    null,
  );
});

test("build 5xx backoff also capped; non-retryable stays null", () => {
  assert.ok(retryDelayMs({ status: 503, attempt: 0, retries: 3, buildPhase: true }).delayMs <= 2000);
  assert.equal(retryDelayMs({ status: 403, attempt: 0, retries: 3, buildPhase: true }).delayMs, null);
  assert.equal(retryDelayMs({ status: 403, attempt: 0, retries: 3 }).delayMs, null);
});

// --- Build phase detection + deadline race ---

test("isBuildPhase only true for phase-production-build", () => {
  assert.equal(isBuildPhase({ NEXT_PHASE: "phase-production-build" }), true);
  assert.equal(isBuildPhase({ NEXT_PHASE: "phase-production-server" }), false);
  assert.equal(isBuildPhase({}), false);
});

test("withDeadline resolves fast work, rejects slow work", async () => {
  assert.equal(await withDeadline(Promise.resolve(42), 1000), 42);
  await assert.rejects(
    withDeadline(new Promise((r) => setTimeout(r, 200)), 20),
    DeadlineExceededError,
  );
});

test("build failure circuit trips after 3 consecutive, resets on success", () => {
  const c = new BuildFailureCircuit(3);
  c.recordFailure(); c.recordFailure();
  assert.equal(c.exhausted, false);
  c.recordSuccess();
  c.recordFailure(); c.recordFailure();
  assert.equal(c.exhausted, false);
  c.recordFailure();
  assert.equal(c.exhausted, true);
});

// --- AI provider circuit breaker ---

test("permanent provider errors classified (auth/model/DNS)", () => {
  assert.equal(isPermanentProviderError("Invalid API Key"), true);
  assert.equal(isPermanentProviderError("Thank you for participating in the Stealth Ox Alpha testing period."), true);
  assert.equal(isPermanentProviderError("Cannot connect to API: getaddrinfo ENOTFOUND models.inference.ai.azure.com"), true);
  assert.equal(isPermanentProviderError("model not found"), true);
});

test("transient provider errors never permanent (timeout/429/5xx)", () => {
  assert.equal(isPermanentProviderError("The operation was aborted due to timeout"), false);
  assert.equal(isPermanentProviderError("Delay was aborted"), false);
  assert.equal(isPermanentProviderError("429 rate limit exceeded"), false);
  assert.equal(isPermanentProviderError("503 service unavailable"), false);
  assert.equal(isPermanentProviderError(""), false);
});

test("breaker disables on permanent failure only, per provider", () => {
  const b = new ProviderCircuitBreaker();
  assert.equal(b.recordFailure("google", "aborted due to timeout"), false);
  assert.equal(b.isDisabled("google"), false);
  assert.equal(b.recordFailure("groq", "Invalid API Key"), true);
  assert.equal(b.isDisabled("groq"), true);
  assert.equal(b.isDisabled("google"), false);
  b.reset();
  assert.equal(b.isDisabled("groq"), false);
});
