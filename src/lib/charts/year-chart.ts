/**
 * Year chart engine. Pure ranking logic + server IO.
 * Snapshot source: data/anilist-snapshots/<year>/YYYY-MM-DD.json
 * written daily by GitHub Actions ($0). Live AniList fallback when
 * the folder is missing or empty. AniList serves no history, so
 * Biggest Risers needs 7 snapshots before it shows real deltas.
 */

export const POPULARITY_FLOOR = 5000;
export const CHART_VIEWS = [
  "top-rated",
  "most-popular",
  "non-sequel",
  "risers",
  "most-favourited",
  "trending",
  "hidden-gems",
] as const;
export type ChartView = (typeof CHART_VIEWS)[number];

export interface SnapshotItem {
  id: number;
  averageScore: number | null;
  meanScore?: number | null;
  popularity: number;
  favourites?: number;
  trending?: number;
  title: { english?: string | null; romaji?: string | null };
  format?: string | null;
  status?: string | null;
  episodes?: number | null;
  duration?: number | null;
  season?: string | null;
  seasonYear?: number | null;
  genres?: string[];
  coverImage?: { large?: string; color?: string };
  nextAiringEpisode?: { airingAt: number; episode: number } | null;
  relations?: {
    edges?: { relationType: string; node?: { id: number; format?: string; seasonYear?: number } }[];
  };
}

export interface ChartEntry {
  rank: number;
  anilistId: number;
  slug: string;
  title: string;
  score: number | null;
  popularity: number;
  favourites: number;
  trending: number;
  format: string;
  coverImage: string;
  scoreDelta?: number;
  popularityDelta?: number;
  /** Hidden gems: score percentile minus popularity percentile. */
  divergence?: number;
  genres: string[];
  status?: string | null;
  episodes?: number | null;
  duration?: number | null;
  hasPrequel?: boolean;
  season?: string | null;
  seasonYear?: number | null;
}

export interface Snapshot {
  date: string;
  year: number;
  items: SnapshotItem[];
}

export interface YearChart {
  year: number;
  generatedAt: string;
  source: "snapshot" | "live" | "unavailable";
  snapshotDate: string | null;
  snapshotCount: number;
  views: {
    topRated: ChartEntry[];
    mostPopular: ChartEntry[];
    nonSequel: ChartEntry[];
    risers: ChartEntry[];
    mostFavourited: ChartEntry[];
    trending: ChartEntry[];
    hiddenGems: ChartEntry[];
  };
  risersNotice: string | null;
  /** Full snapshot pool (not just view top-20s) for Discover lanes. */
  entries: ChartEntry[];
}

export function parseChartYear(raw: string | null | undefined): number | null {
  if (!raw || !/^\d{4}$/.test(raw)) return null;
  const year = Number(raw);
  return year >= 2000 && year <= 2100 ? year : null;
}

export function parseChartView(raw: string | null | undefined): ChartView | null {
  return (CHART_VIEWS as readonly string[]).includes(raw ?? "")
    ? (raw as ChartView)
    : null;
}

export function slugifyTitle(title: string): string {
  return title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "untitled";
}

function titleOf(item: SnapshotItem): string {
  return item.title?.english || item.title?.romaji || "Untitled";
}

function toEntry(item: SnapshotItem, rank: number, extra?: Partial<ChartEntry>): ChartEntry {
  const title = titleOf(item);
  return {
    rank,
    anilistId: item.id,
    slug: slugifyTitle(title),
    title,
    score: item.averageScore ?? null,
    popularity: item.popularity ?? 0,
    favourites: item.favourites ?? 0,
    trending: item.trending ?? 0,
    format: item.format ?? "TV",
    coverImage: item.coverImage?.large ?? "",
    genres: item.genres ?? [],
    status: item.status ?? null,
    episodes: item.episodes ?? null,
    duration: item.duration ?? null,
    hasPrequel: (item.relations?.edges ?? []).some((e) => e.relationType === "PREQUEL"),
    season: item.season ?? null,
    seasonYear: item.seasonYear ?? null,
    ...extra,
  };
}

const NON_SEQUEL_FORMATS = new Set(["TV", "TV_SHORT", "MOVIE", "ONA", "OVA"]);

/** Standalone entry point: no PREQUEL edge, real format (no specials/recaps). */
export function isNonSequel(item: SnapshotItem): boolean {
  if (!NON_SEQUEL_FORMATS.has(item.format ?? "")) return false;
  const edges = item.relations?.edges ?? [];
  return !edges.some((e) => e.relationType === "PREQUEL");
}

function byScore(a: SnapshotItem, b: SnapshotItem): number {
  return (
    (b.averageScore ?? -1) - (a.averageScore ?? -1) ||
    (b.popularity ?? 0) - (a.popularity ?? 0)
  );
}

export function rankTopRated(items: SnapshotItem[], limit = 20): ChartEntry[] {
  return items
    .filter((i) => i.averageScore != null && (i.popularity ?? 0) >= POPULARITY_FLOOR)
    .sort(byScore)
    .slice(0, limit)
    .map((i, idx) => toEntry(i, idx + 1));
}

export function rankMostPopular(items: SnapshotItem[], limit = 20): ChartEntry[] {
  return [...items]
    .sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0))
    .slice(0, limit)
    .map((i, idx) => toEntry(i, idx + 1));
}

export function rankNonSequel(items: SnapshotItem[], limit = 20): ChartEntry[] {
  return items
    .filter(
      (i) =>
        isNonSequel(i) &&
        i.averageScore != null &&
        (i.popularity ?? 0) >= POPULARITY_FLOOR
    )
    .sort(byScore)
    .slice(0, limit)
    .map((i, idx) => toEntry(i, idx + 1));
}

export function rankMostFavourited(items: SnapshotItem[], limit = 20): ChartEntry[] {
  return items
    .filter((i) => (i.favourites ?? 0) > 0)
    .sort(
      (a, b) =>
        (b.favourites ?? 0) - (a.favourites ?? 0) ||
        (b.popularity ?? 0) - (a.popularity ?? 0)
    )
    .slice(0, limit)
    .map((i, idx) => toEntry(i, idx + 1));
}

export function rankTrending(items: SnapshotItem[], limit = 20): ChartEntry[] {
  return items
    .filter((i) => (i.trending ?? 0) > 0)
    .sort(
      (a, b) =>
        (b.trending ?? 0) - (a.trending ?? 0) ||
        (b.popularity ?? 0) - (a.popularity ?? 0)
    )
    .slice(0, limit)
    .map((i, idx) => toEntry(i, idx + 1));
}

export const HIDDEN_GEM_MIN_SCORE = 75;
export const HIDDEN_GEM_POPULARITY_FLOOR = 1000;

/** Percentile rank (0-100) of value within values; ties share the middle. */
export function percentileRank(values: number[], value: number): number {
  if (values.length === 0) return 0;
  const below = values.filter((v) => v < value).length;
  const equal = values.filter((v) => v === value).length;
  return ((below + equal / 2) / values.length) * 100;
}

/**
 * Hidden gems: score >= 75 with a small popularity floor, ranked by
 * divergence = score percentile - popularity percentile within the
 * eligible pool. High divergence = loved by its few viewers, ignored
 * by the crowd. Percentiles keep the two scales comparable.
 */
export function rankHiddenGems(items: SnapshotItem[], limit = 20): ChartEntry[] {
  const eligible = items.filter(
    (i) =>
      i.averageScore != null &&
      i.averageScore >= HIDDEN_GEM_MIN_SCORE &&
      (i.popularity ?? 0) >= HIDDEN_GEM_POPULARITY_FLOOR
  );
  const scores = eligible.map((i) => i.averageScore as number);
  const pops = eligible.map((i) => i.popularity ?? 0);
  return eligible
    .map((i) => ({
      item: i,
      divergence:
        Math.round(
          (percentileRank(scores, i.averageScore as number) -
            percentileRank(pops, i.popularity ?? 0)) *
            10
        ) / 10,
    }))
    .sort(
      (a, b) =>
        b.divergence - a.divergence ||
        (b.item.averageScore ?? 0) - (a.item.averageScore ?? 0)
    )
    .slice(0, limit)
    .map((r, idx) => toEntry(r.item, idx + 1, { divergence: r.divergence }));
}

function addDays(dateIso: string, days: number): string {
  const d = new Date(`${dateIso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * Risers: diff latest snapshot vs snapshot closest to 7 days earlier.
 * Needs >= 7 snapshots; otherwise returns honest collecting notice.
 */
export function rankRisers(
  snapshots: Snapshot[],
  todayIso: string,
  limit = 20
): { entries: ChartEntry[]; notice: string | null } {
  const sorted = [...snapshots].sort((a, b) => a.date.localeCompare(b.date));
  if (sorted.length < 7) {
    const first = sorted[0]?.date ?? todayIso;
    const unlock = addDays(first, 7);
    return {
      entries: [],
      notice: `Collecting 7-day baseline — unlocks ${unlock} (${sorted.length}/7 snapshots so far). AniList serves no history, so we snapshot daily and never fake a delta.`,
    };
  }
  const latest = sorted[sorted.length - 1];
  const target = addDays(latest.date, -7);
  const baseline = sorted.reduce((best, s) =>
    Math.abs(Date.parse(s.date) - Date.parse(target)) <
    Math.abs(Date.parse(best.date) - Date.parse(target))
      ? s
      : best
  );
  const before = new Map(baseline.items.map((i) => [i.id, i]));
  const entries = latest.items
    .filter((i) => {
      const prev = before.get(i.id);
      return (
        prev != null &&
        i.averageScore != null &&
        prev.averageScore != null &&
        (i.popularity ?? 0) >= POPULARITY_FLOOR
      );
    })
    .map((i) => {
      const prev = before.get(i.id) as SnapshotItem;
      return {
        item: i,
        scoreDelta: (i.averageScore as number) - (prev.averageScore as number),
        popularityDelta: (i.popularity ?? 0) - (prev.popularity ?? 0),
      };
    })
    .filter((r) => r.scoreDelta !== 0)
    .sort((a, b) => b.scoreDelta - a.scoreDelta || b.popularityDelta - a.popularityDelta)
    .slice(0, limit)
    .map((r, idx) =>
      toEntry(r.item, idx + 1, {
        scoreDelta: r.scoreDelta,
        popularityDelta: r.popularityDelta,
      })
    );
  return { entries, notice: null };
}

export function buildYearChart(
  year: number,
  snapshots: Snapshot[],
  source: YearChart["source"],
  todayIso: string
): YearChart {
  const sorted = [...snapshots].sort((a, b) => a.date.localeCompare(b.date));
  const latest = sorted[sorted.length - 1];
  const items = latest?.items ?? [];
  const risers = rankRisers(sorted, todayIso);
  return {
    year,
    generatedAt: new Date().toISOString(),
    source,
    snapshotDate: latest?.date ?? null,
    snapshotCount: sorted.length,
    views: {
      topRated: rankTopRated(items),
      mostPopular: rankMostPopular(items),
      nonSequel: rankNonSequel(items),
      risers: risers.entries,
      mostFavourited: rankMostFavourited(items),
      trending: rankTrending(items),
      hiddenGems: rankHiddenGems(items),
    },
    risersNotice: risers.notice,
    entries: rankMostPopular(items, items.length),
  };
}

const LIVE_QUERY = `
  query YearChart($page: Int, $start: FuzzyDateInt, $end: FuzzyDateInt) {
    Page(page: $page, perPage: 50) {
      pageInfo { hasNextPage }
      media(type: ANIME, isAdult: false, sort: POPULARITY_DESC,
            startDate_greater: $start, startDate_lesser: $end) {
        id averageScore meanScore popularity favourites trending
        title { english romaji }
        format status episodes duration season seasonYear genres
        coverImage { large color }
        nextAiringEpisode { airingAt episode }
        relations { edges { relationType node { id format seasonYear } } }
      }
    }
  }`;

async function readSnapshots(year: number): Promise<Snapshot[]> {
  try {
    const { readdir, readFile } = await import("node:fs/promises");
    const path = await import("node:path");
    const dir = path.join(process.cwd(), "data", "anilist-snapshots", String(year));
    const files = (await readdir(dir)).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f));
    const snapshots: Snapshot[] = [];
    for (const file of files.sort()) {
      try {
        const parsed = JSON.parse(await readFile(path.join(dir, file), "utf8"));
        if (Array.isArray(parsed.items)) {
          snapshots.push({
            date: parsed.date ?? file.slice(0, 10),
            year,
            items: parsed.items,
          });
        }
      } catch {
        // Skip malformed snapshot file; never crash the chart.
      }
    }
    return snapshots;
  } catch {
    return [];
  }
}

async function fetchLive(year: number): Promise<SnapshotItem[]> {
  const { queryAniList } = await import("@/lib/anilist-client");
  const start = (year - 1) * 10000 + 1231;
  const end = (year + 1) * 10000;
  const items: SnapshotItem[] = [];
  for (let page = 1; page <= 4; page++) {
    const data = await queryAniList(LIVE_QUERY, { page, start, end });
    items.push(...(data?.Page?.media ?? []));
    if (!data?.Page?.pageInfo?.hasNextPage) break;
  }
  return items;
}

/** Archive backfill file (scripts/snapshot-archive.mjs, 2010-2025). */
async function readArchive(year: number): Promise<Snapshot[]> {
  try {
    const { readFile } = await import("node:fs/promises");
    const path = await import("node:path");
    const parsed = JSON.parse(
      await readFile(path.join(process.cwd(), "data", "archive", `${year}.json`), "utf8"),
    );
    if (Array.isArray(parsed.items) && parsed.items.length > 0) {
      return [{ date: parsed.date ?? `${year}-01-01`, year, items: parsed.items }];
    }
  } catch {
    // No archive file yet: honest unavailable, never a 500.
  }
  return [];
}

/**
 * Years with real chart data on disk (daily snapshots + archive files),
 * plus the current/next year which always render (live fallback). Drives
 * generateStaticParams and the sitemap so empty archive years never ship
 * as indexed blank pages.
 */
export async function listChartYears(): Promise<number[]> {
  const years = new Set<number>();
  const now = new Date();
  years.add(now.getUTCFullYear());
  years.add(now.getUTCFullYear() + 1);
  try {
    const { readdir } = await import("node:fs/promises");
    const path = await import("node:path");
    for (const entry of await readdir(path.join(process.cwd(), "data", "anilist-snapshots"))) {
      if (/^\d{4}$/.test(entry)) years.add(Number(entry));
    }
    for (const entry of await readdir(path.join(process.cwd(), "data", "archive"))) {
      const match = /^(\d{4})\.json$/.exec(entry);
      if (match) years.add(Number(match[1]));
    }
  } catch {
    // Missing data dirs: current/next year still render honestly.
  }
  return [...years].sort((a, b) => a - b);
}

export interface AiringEntry {
  anilistId: number;
  title: string;
  coverImage: string;
  episode: number;
  airingAt: number; // unix seconds
  /** Human countdown at fetch time, e.g. "2d 4h" / "5h 12m". */
  countdown: string;
}

/**
 * Homepage airing rail: soonest next episodes from the latest daily
 * snapshots (current + next year). Empty until a snapshot carrying
 * nextAiringEpisode lands — the UI shows a collecting state, no fakes.
 */
export async function getAiringRail(limit = 8): Promise<AiringEntry[]> {
  const nowSec = Math.floor(Date.now() / 1000);
  const currentYear = new Date().getUTCFullYear();
  const seen = new Set<number>();
  const entries: AiringEntry[] = [];
  for (const year of [currentYear, currentYear + 1]) {
    const snapshots = await readSnapshots(year);
    const latest = snapshots[snapshots.length - 1];
    for (const item of latest?.items ?? []) {
      const next = item.nextAiringEpisode;
      if (!next || next.airingAt <= nowSec || seen.has(item.id)) continue;
      seen.add(item.id);
      const diffSec = Math.max(0, next.airingAt - nowSec);
      const days = Math.floor(diffSec / 86400);
      const hours = Math.floor((diffSec % 86400) / 3600);
      entries.push({
        anilistId: item.id,
        title: titleOf(item),
        coverImage: item.coverImage?.large ?? "",
        episode: next.episode,
        airingAt: next.airingAt,
        countdown:
          days > 0 ? `${days}d ${hours}h` : `${hours}h ${Math.floor((diffSec % 3600) / 60)}m`,
      });
    }
  }
  return entries.sort((a, b) => a.airingAt - b.airingAt).slice(0, limit);
}

/** Server-only. Snapshot first, archive, live fallback, honest empty last. */
export async function getYearChart(year: number): Promise<YearChart> {
  const todayIso = new Date().toISOString().slice(0, 10);
  const snapshots = await readSnapshots(year);
  if (snapshots.length > 0) return buildYearChart(year, snapshots, "snapshot", todayIso);
  const archive = await readArchive(year);
  if (archive.length > 0) return buildYearChart(year, archive, "snapshot", todayIso);
  try {
    const items = await fetchLive(year);
    if (items.length > 0) {
      return buildYearChart(
        year,
        [{ date: todayIso, year, items }],
        "live",
        todayIso
      );
    }
  } catch (error) {
    console.error(`[year-chart] live AniList fallback failed for ${year}:`, error);
  }
  return buildYearChart(year, [], "unavailable", todayIso);
}

export const VIEW_LABELS: Record<ChartView, string> = {
  "top-rated": "Top Rated",
  "most-popular": "Most Popular",
  "non-sequel": "Non-Sequel Standouts",
  risers: "Biggest Risers (7d)",
  "most-favourited": "Most Favourited",
  trending: "Trending Now",
  "hidden-gems": "Hidden Gems",
};

export function entriesForView(chart: YearChart, view: ChartView): ChartEntry[] {
  switch (view) {
    case "top-rated":
      return chart.views.topRated;
    case "most-popular":
      return chart.views.mostPopular;
    case "non-sequel":
      return chart.views.nonSequel;
    case "risers":
      return chart.views.risers;
    case "most-favourited":
      return chart.views.mostFavourited;
    case "trending":
      return chart.views.trending;
    case "hidden-gems":
      return chart.views.hiddenGems;
  }
}

/** Next-episode/premiere date for a franchise root from daily snapshots:
 *  the root itself airing, or a sequel entry whose PREQUEL edge points at
 *  the root. Null when snapshots carry no such date — never invented. */
export async function getPremiereDateForAnilistId(
  rootAnilistId: number | undefined,
): Promise<{ date: string; label: string } | null> {
  if (!rootAnilistId) return null;
  const nowSec = Math.floor(Date.now() / 1000);
  const currentYear = new Date().getUTCFullYear();
  let best: { airingAt: number; title: string } | null = null;
  for (const year of [currentYear, currentYear + 1]) {
    const snapshots = await readSnapshots(year);
    const latest = snapshots[snapshots.length - 1];
    for (const item of latest?.items ?? []) {
      const next = item.nextAiringEpisode;
      if (!next || next.airingAt <= nowSec) continue;
      const isRoot = item.id === rootAnilistId;
      const isSequel = (item.relations?.edges ?? []).some(
        (e) => e.relationType === "PREQUEL" && e.node?.id === rootAnilistId,
      );
      if (!isRoot && !isSequel) continue;
      if (!best || next.airingAt < best.airingAt) best = { airingAt: next.airingAt, title: titleOf(item) };
    }
  }
  if (!best) return null;
  return {
    date: new Date(best.airingAt * 1000).toISOString().slice(0, 10),
    label: `Next episode of ${best.title} from our AniList snapshot`,
  };
}
