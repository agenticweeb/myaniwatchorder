/**
 * Watchlist model + merge. Pure functions, unit-tested.
 *
 * Storage: local Zustand store; account sync rides inside
 * user_progress.progress_data under the reserved "__watchlist" key
 * (zero DB schema change). Every progress_data iterator must skip
 * reserved keys starting with "__".
 *
 * Removals write tombstones (deleted: true, fresh updatedAt) so a stale
 * tab/device copy can never resurrect a removed show. Tombstones older
 * than 90 days get pruned during merge.
 */

export type WatchlistStatus =
  | "plan_to_watch"
  | "watching"
  | "completed"
  | "dropped";

export const WATCHLIST_STATUSES: WatchlistStatus[] = [
  "plan_to_watch",
  "watching",
  "completed",
  "dropped",
];

export const WATCHLIST_STATUS_LABELS: Record<WatchlistStatus, string> = {
  plan_to_watch: "Plan to Watch",
  watching: "Watching",
  completed: "Completed",
  dropped: "Dropped",
};

export interface WatchlistItem {
  slug: string;
  anilistId?: number;
  title: string;
  coverImage?: string;
  status: WatchlistStatus;
  addedAt: string;
  updatedAt: string;
  deleted?: boolean;
}

export type WatchlistMap = Record<string, WatchlistItem>;

export const WATCHLIST_KEY = "__watchlist";
const TOMBSTONE_TTL_MS = 90 * 24 * 60 * 60 * 1000;

function time(value: string | null | undefined): number | null {
  if (!value) return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function addToWatchlist(
  map: WatchlistMap,
  input: { slug: string; anilistId?: number; title: string; coverImage?: string },
  nowIso: string,
  status: WatchlistStatus = "plan_to_watch"
): WatchlistMap {
  const existing = map[input.slug];
  return {
    ...map,
    [input.slug]: {
      slug: input.slug,
      anilistId: input.anilistId ?? existing?.anilistId,
      title: input.title || existing?.title || input.slug,
      coverImage: input.coverImage ?? existing?.coverImage,
      status,
      addedAt: existing && !existing.deleted ? existing.addedAt : nowIso,
      updatedAt: nowIso,
    },
  };
}

export function setWatchlistStatus(
  map: WatchlistMap,
  slug: string,
  status: WatchlistStatus,
  nowIso: string
): WatchlistMap {
  const existing = map[slug];
  if (!existing || existing.deleted) return map;
  return { ...map, [slug]: { ...existing, status, updatedAt: nowIso } };
}

export function removeFromWatchlist(
  map: WatchlistMap,
  slug: string,
  nowIso: string
): WatchlistMap {
  const existing = map[slug];
  if (!existing) return map;
  return {
    ...map,
    [slug]: { ...existing, deleted: true, updatedAt: nowIso },
  };
}

export function visibleWatchlistItems(map: WatchlistMap): WatchlistItem[] {
  return Object.values(map)
    .filter((item) => !item.deleted)
    .sort((a, b) => (time(b.updatedAt) ?? 0) - (time(a.updatedAt) ?? 0));
}

/**
 * Recency-aware merge: per slug, the side with the newer updatedAt wins.
 * A newer tombstone beats an older live copy (removals never resurrect);
 * a newer re-add beats an older tombstone. Ties prefer the tombstone.
 */
export function mergeWatchlist(
  local: WatchlistMap,
  remote: WatchlistMap | null | undefined,
  nowMs: number = Date.now()
): WatchlistMap {
  const merged: WatchlistMap = { ...local };
  for (const [slug, cloud] of Object.entries(remote || {})) {
    const browser = merged[slug];
    if (!browser) {
      merged[slug] = cloud;
      continue;
    }
    const lt = time(browser.updatedAt);
    const ct = time(cloud.updatedAt);
    if (ct !== null && (lt === null || ct > lt)) merged[slug] = cloud;
    else if (ct !== null && lt !== null && ct === lt && cloud.deleted && !browser.deleted)
      merged[slug] = cloud;
  }
  for (const [slug, item] of Object.entries(merged)) {
    if (!item.deleted) continue;
    const t = time(item.updatedAt);
    if (t !== null && nowMs - t > TOMBSTONE_TTL_MS) delete merged[slug];
  }
  return merged;
}

/** Pack progress + watchlist into the progress_data JSON blob. */
export function packProgressData<T>(
  progressMap: Record<string, T>,
  watchlist: WatchlistMap
): Record<string, unknown> {
  const { [WATCHLIST_KEY]: _dropped, ...progress } = progressMap as Record<
    string,
    unknown
  >;
  void _dropped;
  return { ...progress, [WATCHLIST_KEY]: { v: 1, items: watchlist } };
}

/** Split a progress_data blob back into progress entries + watchlist. */
export function unpackProgressData<T>(
  data: Record<string, unknown> | null | undefined
): { progressMap: Record<string, T>; watchlist: WatchlistMap } {
  const progressMap: Record<string, T> = {};
  const watchlist: WatchlistMap = {};
  for (const [key, value] of Object.entries(data || {})) {
    if (key === WATCHLIST_KEY) {
      const items = (value as { items?: unknown } | null)?.items;
      if (items && typeof items === "object") {
        for (const [slug, item] of Object.entries(items as Record<string, unknown>)) {
          const candidate = item as Partial<WatchlistItem> | null;
          if (
            candidate &&
            typeof candidate === "object" &&
            typeof candidate.title === "string" &&
            typeof candidate.addedAt === "string" &&
            typeof candidate.updatedAt === "string" &&
            WATCHLIST_STATUSES.includes(candidate.status as WatchlistStatus)
          ) {
            watchlist[slug] = { ...(candidate as WatchlistItem), slug };
          }
        }
      }
      continue;
    }
    if (key.startsWith("__")) continue;
    progressMap[key] = value as T;
  }
  return { progressMap, watchlist };
}
