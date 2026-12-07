/**
 * Dynamic per-episode filler & recap enrichment via Jikan v4 (MyAnimeList).
 * Runs for long-running TV entries (>= 24 eps) that lack a curated arc-map,
 * populating `entry.innerOrder.ranges` so users get episode-level filler
 * skip ranges for ANY anime (e.g. Black Clover, Boruto, Inuyasha, Fairy Tail).
 */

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
}

const MAX_PAGES_PER_ANIME = 4; // up to 400 episodes, bounded for latency
const PAGE_TIMEOUT_MS = 3000;

async function fetchJikanFillerData(malId: number): Promise<DynamicInnerOrder | null> {
  const allEpisodes: JikanEpisode[] = [];

  for (let page = 1; page <= MAX_PAGES_PER_ANIME; page++) {
    try {
      const res = await fetch(
        `https://api.jikan.moe/v4/anime/${malId}/episodes?page=${page}`,
        {
          next: { revalidate: 86400 },
          signal: AbortSignal.timeout(PAGE_TIMEOUT_MS),
        }
      );
      if (!res.ok) break;
      const json = await res.json();
      const rows: JikanEpisode[] = Array.isArray(json?.data) ? json.data : [];
      if (rows.length === 0) break;
      allEpisodes.push(...rows);

      const hasNext = Boolean(json?.pagination?.has_next_page);
      if (!hasNext) break;
    } catch {
      break;
    }
  }

  if (allEpisodes.length === 0) return null;

  const sorted = [...allEpisodes].sort((a, b) => a.mal_id - b.mal_id);
  const ranges: DynamicInnerRange[] = [];
  let canonEpisodes = 0;
  let fillerEpisodes = 0;

  let currentStart = sorted[0].mal_id;
  let currentEnd = sorted[0].mal_id;
  let currentType: DynamicInnerRange["type"] = sorted[0].filler
    ? "filler"
    : sorted[0].recap
      ? "recap"
      : "canon";

  const countType = (t: DynamicInnerRange["type"], n = 1) => {
    if (t === "canon") canonEpisodes += n;
    else fillerEpisodes += n;
  };
  countType(currentType);

  for (let i = 1; i < sorted.length; i++) {
    const ep = sorted[i];
    const t: DynamicInnerRange["type"] = ep.filler ? "filler" : ep.recap ? "recap" : "canon";
    countType(t);

    if (t === currentType && ep.mal_id === currentEnd + 1) {
      currentEnd = ep.mal_id;
    } else {
      ranges.push({
        start: currentStart,
        end: currentEnd,
        type: currentType,
        title:
          currentType === "canon"
            ? "Canon episodes"
            : currentType === "recap"
              ? "Recap"
              : "Filler (Skippable)",
      });
      currentStart = ep.mal_id;
      currentEnd = ep.mal_id;
      currentType = t;
    }
  }

  ranges.push({
    start: currentStart,
    end: currentEnd,
    type: currentType,
    title:
      currentType === "canon"
        ? "Canon episodes"
        : currentType === "recap"
          ? "Recap"
          : "Filler (Skippable)",
  });

  // Only attach if Jikan actually flagged filler or recap episodes
  if (fillerEpisodes === 0) return null;

  return {
    totalEpisodes: sorted.length,
    canonEpisodes,
    fillerEpisodes,
    ranges,
  };
}

export async function enrichPathsWithJikanFiller(paths: any[]): Promise<void> {
  if (!Array.isArray(paths) || paths.length === 0) return;

  const malIds = new Set<number>();
  for (const p of paths) {
    for (const g of p.groups || []) {
      for (const entry of g.entries || []) {
        const eps = entry.episodeCount || entry.episodes || 0;
        const malId = Number(entry.malId);
        if (
          entry.format === "TV" &&
          eps >= 24 &&
          Number.isFinite(malId) &&
          malId > 0 &&
          !(entry.innerOrder?.ranges?.length > 0)
        ) {
          malIds.add(malId);
        }
      }
    }
  }

  if (malIds.size === 0) return;

  // Cap concurrent fetches to 2 long-running TV entries per watch order
  const targetIds = Array.from(malIds).slice(0, 2);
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
        if (!inner || entry.innerOrder?.ranges?.length > 0) continue;

        entry.innerOrder = inner;
        const fillerLabel = `MAL/Jikan reports ${inner.fillerEpisodes} filler/recap episodes out of ${inner.totalEpisodes} — expand Arc map below to skip them.`;
        entry.tierReason = entry.tierReason
          ? `${entry.tierReason}. ${fillerLabel}`
          : fillerLabel;
      }
    }
  }
}
