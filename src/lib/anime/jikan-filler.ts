/**
 * Episode-level filler enrichment for long-running TV entries.
 *
 * Order of sources:
 * 1. Curated arc maps (src/data/arc-maps) converted to innerOrder — covers
 *    One Piece, Detective Conan, Naruto Shippuden and friends with no cap.
 * 2. Jikan v4 (MyAnimeList) per-episode filler/recap flags for everything
 *    else, capped at 4 pages (~400 episodes) for latency. When the cap (or
 *    a mid-fetch error) truncates the data, the result is flagged
 *    `truncated` and labeled as partial — never presented as the total.
 */

import { getCuratedArcMap } from "@/data/arc-maps";
import { arcMapToInnerOrder } from "@/lib/anime/arc-inner-order";
import {
  buildFillerLabel,
  isJikanTruncated,
  MAX_JIKAN_ENTRIES_PER_ORDER,
  MAX_JIKAN_PAGES,
} from "@/lib/anime/jikan-labels";
import type { InnerOrder, WatchOrderPathV2 } from "@/types/intelligent";

interface JikanEpisode {
  mal_id: number;
  title?: string;
  filler?: boolean;
  recap?: boolean;
}

export interface DynamicInnerRange {
  start: number;
  end: number;
  type: "canon" | "filler" | "recap";
  title?: string;
}

export interface DynamicInnerOrder {
  totalEpisodes: number;
  canonEpisodes: number;
  fillerEpisodes: number;
  ranges: DynamicInnerRange[];
  /** True when fetching stopped before the last episode (cap or error). */
  truncated: boolean;
  source: "jikan";
}

const PAGE_TIMEOUT_MS = 3000;


async function fetchJikanFillerData(malId: number): Promise<DynamicInnerOrder | null> {
  const allEpisodes: JikanEpisode[] = [];
  let pagesFetched = 0;
  let hasNextPage = false;
  let hadError = false;

  for (let page = 1; page <= MAX_JIKAN_PAGES; page++) {
    try {
      const res = await fetch(
        `https://api.jikan.moe/v4/anime/${malId}/episodes?page=${page}`,
        {
          next: { revalidate: 86400 },
          signal: AbortSignal.timeout(PAGE_TIMEOUT_MS),
        }
      );
      if (!res.ok) {
        hadError = allEpisodes.length > 0;
        break;
      }
      const json = await res.json();
      const rows: JikanEpisode[] = Array.isArray(json?.data) ? json.data : [];
      if (rows.length === 0) break;
      allEpisodes.push(...rows);
      pagesFetched = page;
      hasNextPage = Boolean(json?.pagination?.has_next_page);
      if (!hasNextPage) break;
    } catch {
      hadError = allEpisodes.length > 0;
      break;
    }
  }

  if (allEpisodes.length === 0) return null;

  const sorted = [...allEpisodes].sort((a, b) => a.mal_id - b.mal_id);
  const ranges: DynamicInnerRange[] = [];
  let canonEpisodes = 0;
  let fillerEpisodes = 0;

  const typeOf = (ep: JikanEpisode): DynamicInnerRange["type"] =>
    ep.filler ? "filler" : ep.recap ? "recap" : "canon";
  const titleOf = (t: DynamicInnerRange["type"]) =>
    t === "canon" ? "Canon episodes" : t === "recap" ? "Recap" : "Filler (Skippable)";

  let currentStart = sorted[0].mal_id;
  let currentEnd = sorted[0].mal_id;
  let currentType = typeOf(sorted[0]);
  const countType = (t: DynamicInnerRange["type"]) => {
    if (t === "canon") canonEpisodes += 1;
    else fillerEpisodes += 1;
  };
  countType(currentType);

  for (let i = 1; i < sorted.length; i++) {
    const ep = sorted[i];
    const t = typeOf(ep);
    countType(t);
    if (t === currentType && ep.mal_id === currentEnd + 1) {
      currentEnd = ep.mal_id;
    } else {
      ranges.push({ start: currentStart, end: currentEnd, type: currentType, title: titleOf(currentType) });
      currentStart = ep.mal_id;
      currentEnd = ep.mal_id;
      currentType = t;
    }
  }
  ranges.push({ start: currentStart, end: currentEnd, type: currentType, title: titleOf(currentType) });

  if (fillerEpisodes === 0) return null;

  return {
    totalEpisodes: sorted.length,
    canonEpisodes,
    fillerEpisodes,
    ranges,
    truncated: isJikanTruncated({
      pagesFetched,
      hasNextPage,
      hadError,
      episodesFetched: sorted.length,
    }),
    source: "jikan",
  };
}

function toInnerOrder(dynamic: DynamicInnerOrder): InnerOrder {
  const skipEpisodes: number[] = [];
  const watchEpisodes: number[] = [];
  for (const range of dynamic.ranges) {
    const target = range.type === "canon" ? watchEpisodes : skipEpisodes;
    for (let ep = range.start; ep <= range.end; ep++) target.push(ep);
  }
  return {
    totalEpisodes: dynamic.totalEpisodes,
    canonEpisodes: dynamic.canonEpisodes,
    fillerEpisodes: dynamic.fillerEpisodes,
    truncated: dynamic.truncated,
    source: dynamic.source,
    ranges: dynamic.ranges.map((r) => ({
      start: r.start,
      end: r.end,
      type: r.type === "filler" ? "pure_filler" : r.type,
      title: r.title,
    })),
    skipEpisodes,
    watchEpisodes,
  };
}

export async function enrichPathsWithJikanFiller(paths: WatchOrderPathV2[]): Promise<void> {
  if (!Array.isArray(paths) || paths.length === 0) return;

  // 1. Curated arc maps first — no episode cap, no network.
  for (const p of paths) {
    for (const g of p.groups || []) {
      for (const entry of g.entries || []) {
        if (entry.innerOrder?.ranges?.length) continue;
        const anilistId = Number(entry.anilistId);
        if (!Number.isFinite(anilistId) || anilistId <= 0) continue;
        const arcMap = getCuratedArcMap(anilistId);
        if (!arcMap || !arcMap.primaryMediaIds.includes(anilistId)) continue;
        const inner = arcMapToInnerOrder(arcMap, anilistId, entry.episodeCount);
        if (!inner) continue;
        entry.innerOrder = { ...inner, source: "arc-map" };
        if (inner.fillerEpisodes > 0) {
          const label = `Curated arc map: ${inner.fillerEpisodes} skippable filler episodes out of ${inner.totalEpisodes} mapped — expand the arc map below to skip them.`;
          entry.tierReason = entry.tierReason ? `${entry.tierReason}. ${label}` : label;
        }
      }
    }
  }

  // 2. Jikan fallback for remaining long-running TV entries.
  const malIds = new Set<number>();
  for (const p of paths) {
    for (const g of p.groups || []) {
      for (const entry of g.entries || []) {
        const eps = entry.episodeCount || 0;
        const malId = Number(entry.malId);
        if (
          entry.format === "TV" &&
          eps >= 24 &&
          Number.isFinite(malId) &&
          malId > 0 &&
          !(entry.innerOrder?.ranges?.length)
        ) {
          malIds.add(malId);
        }
      }
    }
  }
  if (malIds.size === 0) return;

  const targetIds = Array.from(malIds).slice(0, MAX_JIKAN_ENTRIES_PER_ORDER);
  const limitDisclosed = malIds.size > MAX_JIKAN_ENTRIES_PER_ORDER;
  const fetched = await Promise.all(
    targetIds.map(async (id) => [id, await fetchJikanFillerData(id)] as const)
  );
  const byMalId = new Map<number, DynamicInnerOrder>();
  for (const [id, data] of fetched) {
    if (data) byMalId.set(id, data);
  }
  if (byMalId.size === 0) return;

  for (const p of paths) {
    for (const g of p.groups || []) {
      for (const entry of g.entries || []) {
        const malId = Number(entry.malId);
        const inner = byMalId.get(malId);
        if (!inner || entry.innerOrder?.ranges?.length) continue;
        entry.innerOrder = toInnerOrder(inner);
        let label = buildFillerLabel(inner);
        if (limitDisclosed) {
          label += ` Filler lookup is limited to the first ${MAX_JIKAN_ENTRIES_PER_ORDER} long-running entries per guide.`;
        }
        entry.tierReason = entry.tierReason ? `${entry.tierReason}. ${label}` : label;
      }
    }
  }
}
