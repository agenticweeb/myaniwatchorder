/**
 * Shareable URL state: path mode + watched progress, encoded compactly in
 * a `?s=` query param. Pure helpers (no DOM) so they unit-test in Node.
 *
 * Safety: decoding is fully validated — malformed, oversized, or hostile
 * codes return null and the page renders normally. Applying a shared
 * snapshot is always an explicit user action (see FlowchartV2 banner);
 * merely opening a shared link never writes to the recipient's store.
 */

export interface SharedState {
  v: 1;
  /** Active watch-order path id, e.g. "path_optimal". */
  pathId?: string;
  /** entryId -> episodes watched. */
  watched: Record<string, number>;
}

const MAX_CODE_LENGTH = 8000;
const MAX_ENTRIES = 500;
const MAX_ID_LENGTH = 80;
const MAX_EPISODES = 100000;

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  const b64 =
    typeof btoa === "function"
      ? btoa(binary)
      : Buffer.from(text, "utf8").toString("base64");
  return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(code: string): string | null {
  try {
    const b64 = code.replace(/-/g, "+").replace(/_/g, "/");
    const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
    if (typeof atob === "function") {
      const binary = atob(padded);
      const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
      return new TextDecoder().decode(bytes);
    }
    return Buffer.from(padded, "base64").toString("utf8");
  } catch {
    return null;
  }
}

/** Encode path mode + progress into a URL-safe share code. */
export function encodeShareState(state: SharedState): string {
  const watched = Object.entries(state.watched)
    .filter(([, eps]) => Number.isFinite(eps) && eps > 0)
    .slice(0, MAX_ENTRIES)
    .map(([id, eps]) => [id, Math.min(MAX_EPISODES, Math.floor(eps))]);
  return toBase64Url(
    JSON.stringify({ v: 1, p: state.pathId || undefined, w: watched })
  );
}

/** Decode + validate a share code. Returns null for anything malformed. */
export function decodeShareState(code: string | null | undefined): SharedState | null {
  if (!code || code.length > MAX_CODE_LENGTH) return null;
  if (!/^[A-Za-z0-9_-]+$/.test(code)) return null;
  const json = fromBase64Url(code);
  if (!json) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object") return null;
  const obj = parsed as Record<string, unknown>;
  if (obj.v !== 1) return null;
  const pathId =
    typeof obj.p === "string" && obj.p.length > 0 && obj.p.length <= 64
      ? obj.p
      : undefined;
  if (!Array.isArray(obj.w) || obj.w.length > MAX_ENTRIES) return null;
  const watched: Record<string, number> = {};
  for (const item of obj.w) {
    if (!Array.isArray(item) || item.length !== 2) return null;
    const [id, eps] = item;
    if (typeof id !== "string" || id.length === 0 || id.length > MAX_ID_LENGTH) return null;
    if (typeof eps !== "number" || !Number.isFinite(eps) || eps < 0 || eps > MAX_EPISODES) return null;
    watched[id] = Math.floor(eps);
  }
  return { v: 1, pathId, watched };
}

/** Append the share code to a base URL (replacing any existing `s`). */
export function buildShareUrl(baseUrl: string, state: SharedState): string {
  const url = new URL(baseUrl);
  url.searchParams.set("s", encodeShareState(state));
  return url.toString();
}

/** Extract + decode the `s` param from a query string. */
export function parseShareParam(search: string): SharedState | null {
  try {
    return decodeShareState(new URLSearchParams(search).get("s"));
  } catch {
    return null;
  }
}

export interface ReceiptEntry {
  episodeCount?: number;
  durationMinutes?: number;
  tier?: string;
  isFiller?: boolean;
}

export interface TimeSavedReceipt {
  /** Episodes on the keep path (not skip-tier, not filler). */
  canonEpisodes: number;
  canonMinutes: number;
  /** Episodes the skip tiers remove. */
  skippedEpisodes: number;
  skippedMinutes: number;
  /** Skipped runtime in hours, one decimal — computed, never rounded up. */
  savedHours: number;
  /** Entries whose duration was assumed (24m) rather than known. */
  assumedDurationEntries: number;
}

const ASSUMED_EPISODE_MINUTES = 24;

/**
 * Honest receipt math: episodes × per-episode duration from the actual
 * entries. No fabricated totals — missing durations are counted and
 * disclosed via assumedDurationEntries.
 */
export function computeTimeSavedReceipt(entries: ReceiptEntry[]): TimeSavedReceipt {
  let canonEpisodes = 0;
  let canonMinutes = 0;
  let skippedEpisodes = 0;
  let skippedMinutes = 0;
  let assumedDurationEntries = 0;
  for (const entry of entries) {
    const eps =
      typeof entry.episodeCount === "number" && entry.episodeCount > 0
        ? Math.floor(entry.episodeCount)
        : 1;
    const known =
      typeof entry.durationMinutes === "number" && entry.durationMinutes > 0;
    if (!known) assumedDurationEntries += 1;
    const minutes = eps * (known ? (entry.durationMinutes as number) : ASSUMED_EPISODE_MINUTES);
    if (entry.tier === "skip" || entry.isFiller) {
      skippedEpisodes += eps;
      skippedMinutes += minutes;
    } else {
      canonEpisodes += eps;
      canonMinutes += minutes;
    }
  }
  return {
    canonEpisodes,
    canonMinutes,
    skippedEpisodes,
    skippedMinutes,
    savedHours: Math.floor((skippedMinutes / 60) * 10) / 10,
    assumedDurationEntries,
  };
}
