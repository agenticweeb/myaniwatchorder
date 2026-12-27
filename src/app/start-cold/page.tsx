import type { Metadata } from "next";
import Link from "next/link";
import { getYearChart, type ChartEntry } from "@/lib/charts/year-chart";
import { chartYears, primaryChartYear } from "@/lib/dynamic-date";
import { ShareBar } from "@/components/ShareBar";
import { PollOfWeek } from "@/components/PollOfWeek";
import { WatchlistButton } from "@/components/WatchlistButton";

export const revalidate = 3600;

const title = "Start Cold Tonight — Anime With Zero Homework";
const description =
  "Non-sequel standouts you can start at episode 1 tonight: no prequel, no 200-episode debt. Filter by genre, ranked from our AniList snapshot.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/start-cold" },
  openGraph: {
    title,
    description,
    images: [{ url: `/api/chart-card?year=${primaryChartYear()}&view=non-sequel`, width: 1600, height: 900, alt: "Non-sequel standouts chart card" }],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: [`/api/chart-card?year=${primaryChartYear()}&view=non-sequel`],
  },
};

/**
 * Start-cold finder: non-sequel entries (no PREQUEL edge in AniList
 * relations) from the current chart-year snapshots, genre-filtered server-side
 * via ?genre=. Real snapshot data only; empty state says so.
 */
export default async function StartColdPage({
  searchParams,
}: {
  searchParams: Promise<{ genre?: string }>;
}) {
  const { genre } = await searchParams;
  const years = chartYears();
  const yearCharts = await Promise.all(years.map((y) => getYearChart(y)));
  const byId = new Map<number, ChartEntry>();
  for (const entry of yearCharts.flatMap((c) => c.views.nonSequel)) {
    if (!byId.has(entry.anilistId)) byId.set(entry.anilistId, entry);
  }
  const all = [...byId.values()].sort(
    (a, b) => (b.score ?? 0) - (a.score ?? 0) || b.popularity - a.popularity
  );
  const genres = [...new Set(all.flatMap((e) => e.genres))].sort();
  const active = genre && genres.includes(genre) ? genre : null;
  const picks = (active ? all.filter((e) => e.genres.includes(active)) : all).slice(0, 24);
  const snapshotDate = yearCharts.map((c) => c.snapshotDate).find(Boolean) ?? null;

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6">
      <p className="text-xs font-black uppercase tracking-[0.25em] text-amber-400">Zero homework</p>
      <h1 className="mt-2 text-4xl font-black text-white">🧊 Start cold tonight</h1>
      <p className="mt-3 max-w-2xl text-zinc-300">
        No prequel. No &ldquo;watch these 14 seasons first.&rdquo; Episode 1 is
        the beginning, and the score says it is worth your evening. Pick a
        genre, press play, argue about it tomorrow.
      </p>
      {snapshotDate ? (
        <p className="mt-2 text-xs text-zinc-500">
          From our AniList snapshot {snapshotDate} · non-sequel = no prequel in
          AniList relations · cover art via AniList.
        </p>
      ) : null}

      <nav aria-label="Genre filter" className="mt-6 flex flex-wrap gap-2">
        <Link
          href="/start-cold"
          aria-current={!active ? "page" : undefined}
          className={`inline-flex min-h-[44px] items-center rounded-full border px-4 text-sm font-bold ${
            !active ? "border-amber-400/60 text-amber-300" : "border-white/15 text-zinc-200 hover:border-amber-400/60 hover:text-amber-300"
          }`}
        >
          All genres
        </Link>
        {genres.map((g) => (
          <Link
            key={g}
            href={`/start-cold?genre=${encodeURIComponent(g)}`}
            aria-current={active === g ? "page" : undefined}
            className={`inline-flex min-h-[44px] items-center rounded-full border px-4 text-sm font-bold ${
              active === g ? "border-amber-400/60 text-amber-300" : "border-white/15 text-zinc-200 hover:border-amber-400/60 hover:text-amber-300"
            }`}
          >
            {g}
          </Link>
        ))}
      </nav>

      {picks.length > 0 ? (
        <ol className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {picks.map((entry, idx) => (
            <li key={entry.anilistId} className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">
              {entry.coverImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={entry.coverImage} alt={`${entry.title} cover`} loading="lazy"
                     className="aspect-[3/4] w-full object-cover" />
              ) : (
                <div aria-hidden className="flex aspect-[3/4] w-full items-center justify-center bg-[#141318] text-3xl font-black text-amber-400/70">
                  {idx + 1}
                </div>
              )}
              <div className="p-3">
                <p className="text-xs font-black text-amber-400">
                  {entry.score != null ? `${entry.score}%` : "unscored"} · {entry.format}
                </p>
                <p className="mt-0.5 line-clamp-2 text-sm font-bold leading-snug text-white">{entry.title}</p>
                <p className="mt-1 text-[11px] text-zinc-500">{entry.genres.join(" · ")}</p>
                <div className="mt-3"><WatchlistButton slug={entry.slug} anilistId={entry.anilistId} title={entry.title} coverImage={entry.coverImage || undefined} /></div>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-8 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-200">
          No start-cold picks in this genre in the current snapshot. Try
          another genre — we would rather show an empty shelf than pad it with
          sequels.
        </p>
      )}

      <p className="mt-8 text-sm text-zinc-400">
        Already deep in a franchise? Check what catching up costs you:{" "}
        <Link href="/charts/time-cost" className="font-bold text-amber-300 hover:text-amber-200">
          Time-Cost rankings →
        </Link>{" "}
        · Full year charts:{" "}
        <Link href={`/charts/${primaryChartYear()}`} className="font-bold text-amber-300 hover:text-amber-200">
          Best Anime of {primaryChartYear()} →
        </Link>
      </p>

      <div className="mt-10"><PollOfWeek /></div>
      <div className="mt-10">
        <ShareBar title="Start cold tonight — anime with zero homework, no prequel debt" url="https://aniwatchorder.cc/start-cold" pinImage={`https://aniwatchorder.cc/api/chart-card?year=${primaryChartYear()}&view=non-sequel&size=pin`} />
      </div>
    </main>
  );
}
