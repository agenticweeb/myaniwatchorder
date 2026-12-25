/**
 * Year chart engine. Pure ranking logic + server IO.
 * Snapshot source: data/anilist-snapshots/<year>/YYYY-MM-DD.json
 * written daily by GitHub Actions ($0). Live AniList fallback when
 * the folder is missing or empty. AniList serves no history, so
 * Biggest Risers needs 7 snapshots before it shows real deltas.
 */

export const POPULARITY_FLOOR = 5000;
export const CHART_VIEWS = ["top-rated", "most-popular", "non-sequel", "risers"] as const;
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
  season?: string | null;
  seasonYear?: number | null;
  genres?: string[];
  coverImage?: { large?: string; color?: string };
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
  format: string;
  coverImage: string;
  scoreDelta?: number;
  popularityDelta?: number;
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
  };
  risersNotice: string | null;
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
    format: item.format ?? "TV",
    coverImage: item.coverImage?.large ?? "",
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
    },
    risersNotice: risers.notice,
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
        format status season seasonYear genres
        coverImage { large color }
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

/** Server-only. Snapshot first, live fallback, honest empty state last. */
export async function getYearChart(year: number): Promise<YearChart> {
  const todayIso = new Date().toISOString().slice(0, 10);
  const snapshots = await readSnapshots(year);
  if (snapshots.length > 0) return buildYearChart(year, snapshots, "snapshot", todayIso);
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
  }
}
