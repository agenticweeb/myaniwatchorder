/** Deep-filter library: pure filter/sort/facet logic over the
 *  snapshot+archive pool. No IO here so tests run offline. */

export interface LibraryEntry {
  anilistId: number;
  slug: string;
  title: string;
  coverImage: string | null;
  score: number | null;
  popularity: number;
  favourites: number;
  trending: number;
  format: string;
  genres: string[];
  season: string | null;
  seasonYear: number | null;
  guideSlug: string | null;
  status: string | null;
  episodes: number | null;
  duration: number | null; // minutes per episode
  hasPrequel: boolean;
  why?: string;
}

export const LIBRARY_SORTS = ["score", "popularity", "favourites", "trending", "newest", "title"] as const;
export type LibrarySort = (typeof LIBRARY_SORTS)[number];
export const LIBRARY_SEASONS = ["WINTER", "SPRING", "SUMMER", "FALL"] as const;

export interface LibraryFilters {
  q: string;
  format: string; // "" = any
  genre: string; // "" = any
  minScore: number; // 0 = any
  year: number | null;
  season: string; // "" = any
  status: string; // "" = any
  length: string; // "" | short | cour | long
  sort: LibrarySort;
}

export const DEFAULT_FILTERS: LibraryFilters = {
  q: "", format: "", genre: "", minScore: 0, year: null, season: "", status: "", length: "", sort: "score",
};

type ParamSource = Record<string, string | string[] | undefined> | URLSearchParams;

function getParam(src: ParamSource, key: string): string {
  if (src instanceof URLSearchParams) return src.get(key) ?? "";
  const v = src[key];
  return Array.isArray(v) ? (v[0] ?? "") : (v ?? "");
}

/** Parse shareable URL params. Unknown values fall back to defaults,
 *  never crash, never silently widen a filter the user set. */
export function parseLibraryFilters(src: ParamSource): LibraryFilters {
  const yearRaw = Number(getParam(src, "year"));
  const scoreRaw = Number(getParam(src, "minScore"));
  const sortRaw = getParam(src, "sort");
  const seasonRaw = getParam(src, "season").toUpperCase();
  return {
    q: getParam(src, "q").slice(0, 80),
    format: getParam(src, "format").toUpperCase().slice(0, 16),
    genre: getParam(src, "genre").slice(0, 40),
    minScore: Number.isFinite(scoreRaw) ? Math.min(100, Math.max(0, Math.round(scoreRaw))) : 0,
    year: Number.isInteger(yearRaw) && yearRaw >= 1950 && yearRaw <= 2100 ? yearRaw : null,
    season: (LIBRARY_SEASONS as readonly string[]).includes(seasonRaw) ? seasonRaw : "",
    status: ["FINISHED", "RELEASING", "NOT_YET_RELEASED"].includes(getParam(src, "status").toUpperCase()) ? getParam(src, "status").toUpperCase() : "",
    length: ["short", "cour", "long"].includes(getParam(src, "length")) ? getParam(src, "length") : "",
    sort: (LIBRARY_SORTS as readonly string[]).includes(sortRaw) ? (sortRaw as LibrarySort) : "score",
  };
}

/** Serialize only non-default filters so shared URLs stay short. */
export function libraryFilterParams(f: LibraryFilters): string {
  const p = new URLSearchParams();
  if (f.q) p.set("q", f.q);
  if (f.format) p.set("format", f.format);
  if (f.genre) p.set("genre", f.genre);
  if (f.minScore > 0) p.set("minScore", String(f.minScore));
  if (f.year) p.set("year", String(f.year));
  if (f.season) p.set("season", f.season);
  if (f.status) p.set("status", f.status);
  if (f.length) p.set("length", f.length);
  if (f.sort !== "score") p.set("sort", f.sort);
  return p.toString();
}

const SEASON_ORDER: Record<string, number> = { WINTER: 0, SPRING: 1, SUMMER: 2, FALL: 3 };

export function filterLibrary(entries: LibraryEntry[], f: LibraryFilters): LibraryEntry[] {
  const q = f.q.trim().toLowerCase();
  const out = entries.filter((e) => {
    if (q && !e.title.toLowerCase().includes(q)) return false;
    if (f.format && e.format !== f.format) return false;
    if (f.genre && !e.genres.includes(f.genre)) return false;
    if (f.minScore > 0 && (e.score ?? -1) < f.minScore) return false;
    if (f.year && e.seasonYear !== f.year) return false;
    if (f.season && e.season !== f.season) return false;
    if (f.status && e.status !== f.status) return false;
    if (f.length) {
      if (e.episodes == null) return false; // unknown length never passes a length filter
      if (f.length === "short" && e.episodes > 13) return false;
      if (f.length === "cour" && (e.episodes < 14 || e.episodes > 26)) return false;
      if (f.length === "long" && e.episodes <= 26) return false;
    }
    return true;
  });
  const byScore = (a: LibraryEntry, b: LibraryEntry) =>
    (b.score ?? -1) - (a.score ?? -1) || b.popularity - a.popularity;
  switch (f.sort) {
    case "popularity": out.sort((a, b) => b.popularity - a.popularity || byScore(a, b)); break;
    case "favourites": out.sort((a, b) => b.favourites - a.favourites || byScore(a, b)); break;
    case "trending": out.sort((a, b) => b.trending - a.trending || byScore(a, b)); break;
    case "newest":
      out.sort((a, b) =>
        (b.seasonYear ?? 0) - (a.seasonYear ?? 0) ||
        (SEASON_ORDER[b.season ?? ""] ?? -1) - (SEASON_ORDER[a.season ?? ""] ?? -1) ||
        byScore(a, b));
      break;
    case "title": out.sort((a, b) => a.title.localeCompare(b.title)); break;
    default: out.sort(byScore);
  }
  return out;
}

export interface LibraryFacets { formats: string[]; genres: string[]; years: number[] }

export function libraryFacets(entries: LibraryEntry[]): LibraryFacets {
  const formats = new Map<string, number>();
  const genres = new Map<string, number>();
  const years = new Set<number>();
  for (const e of entries) {
    if (e.format) formats.set(e.format, (formats.get(e.format) ?? 0) + 1);
    for (const g of e.genres) genres.set(g, (genres.get(g) ?? 0) + 1);
    if (e.seasonYear) years.add(e.seasonYear);
  }
  const byCount = (m: Map<string, number>) =>
    [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([k]) => k);
  return { formats: byCount(formats), genres: byCount(genres), years: [...years].sort((a, b) => b - a) };
}

export function entryHours(e: LibraryEntry): number | null {
  if (!e.episodes || !e.duration) return null;
  return Math.round((e.episodes * e.duration / 60) * 10) / 10;
}
export function lengthLabel(e: LibraryEntry): string {
  const h = entryHours(e);
  if (e.episodes) return `${e.episodes} ep${h ? ` · ~${h}h` : ""}`;
  return e.format === "MOVIE" ? "1 movie" : "Ep count collecting";
}
/** Franchise key: guide slug wins, else title stem before season/part markers. */
export function franchiseKey(e: LibraryEntry): string {
  if (e.guideSlug) return e.guideSlug;
  return e.title.toLowerCase().split(/[:\-–—]|\bseason\b|\bpart\b|\bfinal\b|\b\d+(?:st|nd|rd|th)\b/)[0].trim().replace(/[^a-z0-9]+/g, "-");
}
export function dedupePicks(entries: LibraryEntry[], limit = 24): LibraryEntry[] {
  const seen = new Set<string>(); const out: LibraryEntry[] = [];
  for (const e of entries) { const k = franchiseKey(e); if (seen.has(k)) continue; seen.add(k); out.push(e); if (out.length >= limit) break; }
  return out;
}
/** Overlooked first: high score, small audience. Divergence, not raw score. */
export function overlookedScore(e: LibraryEntry): number {
  return (e.score ?? 0) - Math.log10(Math.max(10, e.popularity)) * 8;
}
export function sortHiddenGems(entries: LibraryEntry[]): LibraryEntry[] {
  return [...entries].sort((a, b) => overlookedScore(b) - overlookedScore(a) || a.popularity - b.popularity);
}

/** Similar-to picks: shared genres weighted, score breaks ties.
 *  Excludes seed, same franchise, and sequels (prequel debt) —
 *  "finished X, watch next" must not answer "X Season 2".
 *  Each pick carries a why line naming the shared genres. */
export function similarEntries(pool: LibraryEntry[], seedGenres: string[], excludeIds: Set<number>, limit = 12, seed?: LibraryEntry): LibraryEntry[] {
  const seedSet = new Set(seedGenres);
  const seedKey = seed ? franchiseKey(seed) : null;
  const ranked = pool
    .filter((e) => !excludeIds.has(e.anilistId) && !e.hasPrequel && e.status !== "NOT_YET_RELEASED"
      && (!seedKey || franchiseKey(e) !== seedKey)
      && e.genres.some((g) => seedSet.has(g)))
    .map((e) => ({ e, shared: e.genres.filter((g) => seedSet.has(g)) }))
    .sort((a, b) => b.shared.length - a.shared.length || (b.e.score ?? -1) - (a.e.score ?? -1) || b.e.popularity - a.e.popularity)
    .map(({ e, shared }) => ({ ...e, why: `Shares ${shared.slice(0, 3).join(" + ")}${e.score ? ` · ${e.score}%` : ""} · ${lengthLabel(e)}` }));
  return dedupePicks(ranked, limit);
}
