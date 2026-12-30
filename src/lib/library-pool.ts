/** Server-only: full snapshot+archive pool for the deep-filter
 *  library and the similar/short/gems indexable pages. Deduped by
 *  AniList id, newest snapshot wins. */
import { getYearChart, listChartYears } from "@/lib/charts/year-chart";
import { SEO_FRANCHISES } from "@/lib/seo/franchises";
import type { LibraryEntry } from "@/lib/discover-library";

export async function loadLibraryPool(): Promise<LibraryEntry[]> {
  const years = await listChartYears();
  const charts = await Promise.all(years.map((y) => getYearChart(y).catch(() => null)));
  const pool = new Map<number, LibraryEntry>();
  // Oldest first so current/next-year snapshots overwrite archive rows.
  for (const chart of charts) {
    if (!chart) continue;
    for (const e of chart.entries) {
      const guide = SEO_FRANCHISES.find((f) => f.anilistId === e.anilistId || f.slug === e.slug);
      pool.set(e.anilistId, {
        anilistId: e.anilistId, slug: e.slug, title: e.title,
        coverImage: e.coverImage || null, score: e.score,
        popularity: e.popularity, favourites: e.favourites, trending: e.trending,
        format: e.format, genres: e.genres,
        season: e.season ?? null, seasonYear: e.seasonYear ?? null,
        guideSlug: guide?.slug ?? null,
        status: e.status ?? null, episodes: e.episodes ?? null,
        duration: e.duration ?? null, hasPrequel: e.hasPrequel ?? false,
      });
    }
  }
  return [...pool.values()];
}
