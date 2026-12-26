import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { WatchlistButton } from "@/components/WatchlistButton";
import {
  getYearChart,
  parseChartYear,
  POPULARITY_FLOOR,
  type ChartEntry,
} from "@/lib/charts/year-chart";

export const revalidate = 3600;
export const dynamicParams = false;

export function generateStaticParams() {
  return [{ year: "2026" }, { year: "2027" }];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ year: string }>;
}): Promise<Metadata> {
  const { year } = await params;
  const title = `Best Anime of ${year} — Top Rated, Most Popular, Non-Sequel Standouts`;
  const description = `AniList-backed ${year} anime charts: top rated, most popular, non-sequel standouts, biggest score risers. Watch orders and filler math, no video streams.`;
  const card = `/api/chart-card?year=${year}&view=top-rated`;
  return {
    title,
    description,
    alternates: { canonical: `/charts/${year}` },
    openGraph: { title, description, images: [{ url: card, width: 1600, height: 900 }] },
    twitter: { card: "summary_large_image", title, description, images: [card] },
  };
}

function ChartSection({
  id,
  title,
  blurb,
  entries,
  notice,
}: {
  id: string;
  title: string;
  blurb: string;
  entries: ChartEntry[];
  notice?: string | null;
}) {
  return (
    <section id={id} className="mt-12">
      <h2 className="text-2xl font-black text-white">{title}</h2>
      <p className="mt-1 text-sm text-zinc-400">{blurb}</p>
      {notice ? (
        <p className="mt-4 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-200">
          {notice}
        </p>
      ) : null}
      {entries.length === 0 && !notice ? (
        <p className="mt-4 text-sm text-zinc-400">
          No data yet for this view. Check back after the next daily snapshot.
        </p>
      ) : null}
      <ol className="mt-4 divide-y divide-white/[0.06]">
        {entries.map((entry) => (
          <li
            key={`${id}-${entry.anilistId}`}
            className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3"
          >
            <span className="w-8 text-lg font-black text-amber-400">{entry.rank}</span>
            {entry.coverImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={entry.coverImage} alt="" loading="lazy"
                   className="h-20 w-14 shrink-0 rounded-lg object-cover" />
            ) : (
              <span aria-hidden className="flex h-20 w-14 shrink-0 items-center justify-center rounded-lg bg-[#141318] text-lg font-black text-amber-400/70">
                {entry.title.slice(0, 1)}
              </span>
            )}
            <span className="min-w-0 flex-1">
              <span className="block truncate font-bold text-white">{entry.title}</span>
              <span className="block text-xs text-zinc-400">
                {entry.format} · score {entry.score ?? "—"} ·{" "}
                {entry.popularity.toLocaleString()} on AniList lists
                {entry.scoreDelta != null
                  ? ` · score ${entry.scoreDelta > 0 ? "+" : ""}${entry.scoreDelta} in 7d`
                  : ""}
              </span>
              {entry.score != null ? (
                <span className="mt-2 block h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-white/10" aria-hidden>
                  <span className="block h-full rounded-full bg-amber-400" style={{ width: `${entry.score}%` }} />
                </span>
              ) : null}
            </span>
            <WatchlistButton
              slug={entry.slug}
              anilistId={entry.anilistId}
              title={entry.title}
              coverImage={entry.coverImage || undefined}
            />
          </li>
        ))}
      </ol>
    </section>
  );
}

export default async function YearChartPage({
  params,
}: {
  params: Promise<{ year: string }>;
}) {
  const { year: rawYear } = await params;
  const year = parseChartYear(rawYear);
  if (year == null) notFound();
  const chart = await getYearChart(year);

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6">
      <h1 className="text-4xl font-black text-white">Best Anime of {year}</h1>
      <p className="mt-3 text-zinc-300">
        Four charts, one data source. Top rated and non-sequel standouts require
        at least {POPULARITY_FLOOR.toLocaleString()} AniList list adds, so tiny
        samples never top the chart. Non-sequel means no prequel entry exists —
        start cold, zero homework. Specials and recaps stay out.
      </p>
      <p className="mt-2 text-xs text-zinc-500">
        Source: AniList data
        {chart.snapshotDate ? `, snapshot ${chart.snapshotDate}` : ""} (
        {chart.source === "snapshot"
          ? `${chart.snapshotCount} daily snapshot${chart.snapshotCount === 1 ? "" : "s"}`
          : chart.source === "live"
            ? "live fetch, snapshot pending"
            : "temporarily unavailable"}
        ). Scores move daily; argue accordingly. Cover art via AniList.
      </p>
      {chart.source === "unavailable" ? (
        <p className="mt-6 rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm text-red-200">
          Chart data is temporarily unavailable. The daily snapshot will refill
          this page — no fake numbers in the meantime.
        </p>
      ) : null}
      <nav aria-label="Chart views"
        className="sticky top-0 z-40 -mx-4 mt-8 flex gap-2 overflow-x-auto border-y border-white/10 bg-black/85 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
        {[["#top-rated", "Top Rated"], ["#most-popular", "Most Popular"], ["#non-sequel", "Non-Sequel"], ["#risers", "Risers"]].map(([href, label]) => (
          <a key={href} href={href}
             className="inline-flex min-h-[44px] shrink-0 items-center rounded-full border border-white/15 px-4 text-sm font-bold text-zinc-200 hover:border-amber-400/60 hover:text-amber-300">
            {label}
          </a>
        ))}
      </nav>
      {chart.views.topRated.length >= 3 ? (
        <section aria-label="Top 3 podium" className="mt-10 grid grid-cols-3 items-end gap-3 sm:gap-5">
          {[chart.views.topRated[1], chart.views.topRated[0], chart.views.topRated[2]].map((entry, i) => (
            <div key={entry.anilistId} className="text-center">
              {entry.coverImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={entry.coverImage} alt={`${entry.title} cover`}
                     className={`mx-auto w-full rounded-2xl object-cover ${i === 1 ? "aspect-[3/4.4] ring-2 ring-amber-400" : "aspect-[3/4]"}`} />
              ) : null}
              <p className="mt-3 text-2xl">{["🥈", "🥇", "🥉"][i]}</p>
              <p className="mt-1 line-clamp-2 text-sm font-black text-white sm:text-base">{entry.title}</p>
              <p className="text-sm font-bold text-amber-400">{entry.score ?? "—"}% · {entry.popularity.toLocaleString()} lists</p>
              <div className="mt-2 flex justify-center">
                <WatchlistButton slug={entry.slug} anilistId={entry.anilistId} title={entry.title} coverImage={entry.coverImage || undefined} />
              </div>
            </div>
          ))}
        </section>
      ) : null}
      <ChartSection
        id="top-rated"
        title="Top Rated"
        blurb="Highest AniList average score, popularity floor applied."
        entries={chart.views.topRated}
      />
      <ChartSection
        id="most-popular"
        title="Most Popular"
        blurb="Most AniList list adds this year. Hype measured, not guessed."
        entries={chart.views.mostPopular}
      />
      <ChartSection
        id="non-sequel"
        title="Non-Sequel Standouts"
        blurb="No prequel, no homework. Start episode 1 tonight."
        entries={chart.views.nonSequel}
      />
      <ChartSection
        id="risers"
        title="Biggest Risers (7d)"
        blurb="Score delta vs 7 days ago, from our daily snapshots."
        entries={chart.views.risers}
        notice={chart.risersNotice}
      />
    </main>
  );
}
