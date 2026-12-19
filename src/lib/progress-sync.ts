import type { EntryProgress, UserProgress } from "@/types";

/** Parse an ISO timestamp; returns null for missing/invalid values (never NaN). */
export function parseTimestamp(value: string | null | undefined): number | null {
  if (!value) return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
}

/** Latest valid timestamp as ISO, or the fallback when neither side parses. */
export function latestIso(
  a: string | null | undefined,
  b: string | null | undefined,
  fallback: string
): string {
  const times = [parseTimestamp(a), parseTimestamp(b)].filter(
    (t): t is number => t !== null
  );
  if (times.length === 0) return fallback;
  return new Date(Math.max(...times)).toISOString();
}

function entryTime(
  entry: EntryProgress | undefined,
  franchise: UserProgress | undefined
): number | null {
  return (
    parseTimestamp(entry?.updatedAt) ??
    parseTimestamp(entry?.watchedAt) ??
    parseTimestamp(franchise?.lastUpdated)
  );
}

/**
 * Recency-aware merge. The side whose franchise/entry was touched most
 * recently wins per entry — so deliberately un-watching or resetting on one
 * device is not resurrected by a stale copy with a higher episode count.
 * Rating/notes from the losing side are preserved when the winner lacks them.
 * With no usable timestamps, falls back to higher episode count.
 */
export function mergeProgress(
  local: Record<string, UserProgress>,
  remote: Record<string, UserProgress> | null | undefined
): Record<string, UserProgress> {
  const merged: Record<string, UserProgress> = { ...(remote || {}), ...local };
  for (const [id, cloud] of Object.entries(remote || {})) {
    const browser = local[id];
    if (!browser) {
      merged[id] = cloud;
      continue;
    }
    const localTime = parseTimestamp(browser.lastUpdated);
    const cloudTime = parseTimestamp(cloud.lastUpdated);
    const entries: Record<string, EntryProgress> = {};
    const entryIds = new Set([
      ...Object.keys(cloud.entries || {}),
      ...Object.keys(browser.entries || {}),
    ]);
    for (const entryId of entryIds) {
      const cloudEntry = cloud.entries?.[entryId];
      const browserEntry = browser.entries?.[entryId];
      if (!browserEntry) {
        if (cloudEntry) entries[entryId] = cloudEntry;
        continue;
      }
      if (!cloudEntry) {
        entries[entryId] = browserEntry;
        continue;
      }
      const lt = entryTime(browserEntry, browser) ?? localTime;
      const ct = entryTime(cloudEntry, cloud) ?? cloudTime;
      let winner: EntryProgress;
      let loser: EntryProgress;
      if (lt !== null && ct !== null && lt !== ct) {
        [winner, loser] = lt > ct ? [browserEntry, cloudEntry] : [cloudEntry, browserEntry];
      } else if ((browserEntry.episodesWatched || 0) >= (cloudEntry.episodesWatched || 0)) {
        [winner, loser] = [browserEntry, cloudEntry];
      } else {
        [winner, loser] = [cloudEntry, browserEntry];
      }
      entries[entryId] = {
        ...winner,
        rating: winner.rating ?? loser.rating,
        notes: winner.notes ?? loser.notes,
      };
    }
    const totalWatched = Object.values(entries).reduce(
      (sum, entry) => sum + (entry.episodesWatched || 0),
      0
    );
    const newer =
      localTime !== null && cloudTime !== null
        ? localTime >= cloudTime
          ? browser
          : cloud
        : browser;
    merged[id] = {
      ...cloud,
      ...newer,
      entries,
      totalWatched,
      totalEpisodes: Math.max(cloud.totalEpisodes || 0, browser.totalEpisodes || 0),
      totalEntries: Math.max(cloud.totalEntries || 0, browser.totalEntries || 0),
      lastUpdated: latestIso(
        cloud.lastUpdated,
        browser.lastUpdated,
        latestIso(cloud.startedAt, browser.startedAt, new Date(0).toISOString())
      ),
    };
  }
  return merged;
}

/** Apply an episode-count change, preserving rating/notes on the entry. */
export function applyEpisodeProgress(
  existing: EntryProgress | undefined,
  episodesWatched: number,
  maxEpisodes: number,
  nowIso: string
): EntryProgress {
  const clamped = Math.max(0, Math.min(episodesWatched, maxEpisodes));
  return {
    ...existing,
    watched: clamped >= maxEpisodes,
    episodesWatched: clamped,
    maxEpisodes,
    watchedAt: clamped >= maxEpisodes ? nowIso : existing?.watchedAt,
    updatedAt: nowIso,
  };
}

export interface ProgressUpsertPayload {
  /** Primary key of user_progress; equals the auth user id (account/settings/
   * generation-history all key rows by id). Omitting it fails inserts. */
  id: string;
  user_id: string;
  progress_data: Record<string, UserProgress>;
  updated_at: string;
}

export function buildUpsertPayload(
  userId: string,
  progressMap: Record<string, UserProgress>,
  nowIso: string
): ProgressUpsertPayload {
  return { id: userId, user_id: userId, progress_data: progressMap, updated_at: nowIso };
}

/**
 * Stale-tab guard: if the cloud row was written after the snapshot we are
 * about to save was taken, another tab/device is ahead — merge instead of
 * clobbering.
 */
export function cloudIsNewer(
  cloudUpdatedAt: string | null | undefined,
  snapshotTakenAt: number
): boolean {
  const cloudTime = parseTimestamp(cloudUpdatedAt);
  return cloudTime !== null && cloudTime > snapshotTakenAt;
}

export interface DebouncedSaver<T> {
  schedule: (userId: string, data: T) => void;
  cancel: () => void;
  pendingUserId: () => string | null;
}

/**
 * Debounce that captures the user_id (and data snapshot) at schedule time.
 * Scheduling for a different user cancels the previous pending save, so one
 * account's progress can never be written under another account. cancel()
 * (sign-out) drops the pending save entirely.
 */
export function createDebouncedSaver<T>(options: {
  delayMs: number;
  save: (userId: string, data: T) => void | Promise<void>;
  setTimeoutFn?: typeof setTimeout;
  clearTimeoutFn?: typeof clearTimeout;
}): DebouncedSaver<T> {
  const setT = options.setTimeoutFn ?? setTimeout;
  const clearT = options.clearTimeoutFn ?? clearTimeout;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let pending: { userId: string; data: T } | null = null;

  const cancel = () => {
    if (timer !== null) clearT(timer);
    timer = null;
    pending = null;
  };

  return {
    schedule(userId, data) {
      if (pending && pending.userId !== userId) cancel();
      if (timer !== null) clearT(timer);
      pending = { userId, data };
      timer = setT(() => {
        const job = pending;
        timer = null;
        pending = null;
        if (job) void options.save(job.userId, job.data);
      }, options.delayMs);
    },
    cancel,
    pendingUserId: () => pending?.userId ?? null,
  };
}
