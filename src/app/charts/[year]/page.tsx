import { FeatureRail } from "@/components/FeatureRail";
import type { Metadata } from "next";
import { ChartTabs } from "@/components/ChartTabs";
import { notFound } from "next/navigation";
import { WatchlistButton } from "@/components/WatchlistButton";
import { ShareBar } from "@/components/ShareBar";
import { PollOfWeek } from "@/components/PollOfWeek";
import { faqSchema } from "@/lib/seo/answers";
import {
  getYearChart,
  listChartYears,
  parseChartYear,
  POPULARITY_FLOOR,
  type ChartEntry,
} from "@/lib/charts/year-chart";

export const revalidate = 3600;
export const dynamicParams = false;

export async function generateStaticParams() {
  // Current/next year always; archive years only once their data file
  // lands (scripts/snapshot-archive.mjs), so no blank indexed pages.
  const years = await listChartYears();
  return years.map((year) => ({ year: String(year) }));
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
  metric,
}: {
  id: string;
  title: string;
  blurb: string;
  entries: ChartEntry[];
  notice?: string | null;
  metric?: "favourites" | "trending" | "divergence";
}) {
  return (
    <section id={id} className="mt-14 scroll-mt-20 sm:scroll-mt-[124px]">
      <h2 className="section-title">{title}</h2>
      <p className="mt-1 text-sm text-zinc-400">{blurb}</p>
      {notice ? (
        <p className="mt-4 rounded-lg border border-white/15 bg-white/[0.04] px-4 py-3 text-sm text-zinc-200">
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
            className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg px-3 py-3 transition hover:bg-white/[0.03]"
          >
            <span className="w-8 text-lg font-black text-zinc-300">{entry.rank}</span>
            {entry.coverImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={entry.coverImage} alt="" loading="lazy"
                   className="h-20 w-14 shrink-0 rounded-lg object-cover" />
            ) : (
              <span aria-hidden className="flex h-20 w-14 shrink-0 items-center justify-center rounded-lg bg-[#141318] text-lg font-black text-zinc-500">
                {entry.title.slice(0, 1)}
              </span>
            )}
            <span className="min-w-0 flex-1">
              <span className="line-clamp-2 text-sm font-bold leading-snug text-white sm:text-base">{entry.title}</span>
              <span className="block text-xs text-zinc-400">
                {entry.format} · score {entry.score ?? "—"} ·{" "}
                {entry.popularity.toLocaleString()} on AniList lists
                {entry.scoreDelta != null
                  ? ` · score ${entry.scoreDelta > 0 ? "+" : ""}${entry.scoreDelta} in 7d`
                  : ""}
                {metric === "favourites"
                  ? ` · ${entry.favourites.toLocaleString()} favourites`
                  : metric === "trending"
                    ? ` · trending ${entry.trending.toLocaleString()}`
                    : metric === "divergence" && entry.divergence != null
                      ? ` · loved by few +${entry.divergence}`
                      : ""}
              </span>
              {entry.score != null ? (
                <span className="mt-2 block h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-white/10" aria-hidden>
                  <span className="block h-full rounded-full bg-zinc-200" style={{ width: `${entry.score}%` }} />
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
  const isArchive = year < new Date().getUTCFullYear();

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6">
      <ChartTabs current={`/charts/${year}`} />
      <p className="issue-header mt-8 text-[#e63b2e]">Issue — Charts, settled with numbers</p>
      <h1 className="page-title mt-2 tracking-tight text-[#f2ead9] sm:">Best Anime of {year}</h1>
      <p className="mt-3 text-zinc-300">
        The {year} fights, settled with numbers: highest rated, most wanted,
        start-cold standouts, hidden gems. Top rated needs at least{" "}
        {POPULARITY_FLOOR.toLocaleString()} AniList list adds — no 12-vote
        masterpieces. Disagree? That is the point.{isArchive ? " Archive year: trending and risers are hidden — momentum from back then is gone, and favourites below are current values." : ""}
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
      {chart.views.topRated[0] ? (
        <section aria-label="Direct answer" className="mt-6 max-w-3xl rounded-lg border-2 border-[#f2ead9]/25 bg-white/[0.03] p-5">
          <h2 className="text-lg font-bold text-white">What is the best anime of {year}?</h2>
          <p className="mt-2 text-sm leading-6 text-zinc-300">
            {chart.views.topRated[0].title} leads {year} at {chart.views.topRated[0].score}% on AniList,
            ahead of {chart.views.topRated[1]?.title ?? "the field"} ({chart.views.topRated[1]?.score ?? "—"}%)
            and {chart.views.topRated[2]?.title ?? "third place"} ({chart.views.topRated[2]?.score ?? "—"}%).
            Rankings need {POPULARITY_FLOOR.toLocaleString()}+ list adds, so small-sample scores cannot
            hijack the crown; popularity, favourites and hidden-gem views below settle the other fights.
          </p>
        </section>
      ) : null}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema([
        { q: `What is the best anime of ${year}?`, a: chart.views.topRated[0] ? `${chart.views.topRated[0].title} at ${chart.views.topRated[0].score}% on AniList, from snapshot data with a ${POPULARITY_FLOOR.toLocaleString()}+ list-add floor.` : `Chart data for ${year} is collecting; no winner is asserted without snapshot data.` },
        { q: `What ${year} anime should I watch next?`, a: "Start with the non-sequel standouts for zero homework, hidden gems for overlooked quality, or filter the full library on Discover by genre, rating and season." },
      ])) }} />
      {chart.source === "unavailable" ? (
        <p className="mt-6 rounded-lg border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm text-red-200">
          Chart data is temporarily unavailable. The daily snapshot will refill
          this page — no fake numbers in the meantime.
        </p>
      ) : null}
      <div className="mt-8"><FeatureRail /></div>
      <nav aria-label="Chart views"
        className="relative z-40 sm:sticky sm:top-[72px] mt-8 flex h-[52px] flex-nowrap items-center gap-2 overflow-x-auto whitespace-nowrap rounded-lg border border-white/10 bg-black/90 px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {[[ "#top-rated", "Top Rated"], ["#most-popular", "Most Popular"], ["#non-sequel", "Non-Sequel"], ["#most-favourited", "Most Favourited"], ...(isArchive ? [] : [["#trending", "Trending"]]), ["#hidden-gems", "Hidden Gems"], ...(isArchive ? [] : [["#risers", "Risers"]])].map(([href, label]) => (
          <a key={href} href={href}
             className="inline-flex min-h-[44px] shrink-0 items-center rounded-md border border-white/15 px-4 text-sm font-bold text-zinc-200 hover:border-white/40 hover:text-white">
            {label}
          </a>
        ))}
      </nav>
      {chart.views.topRated.length >= 3 ? (
      <section aria-label="Top 3 podium" className="paper-band mt-10 grid grid-cols-3 items-end gap-3 px-4 py-10 sm:gap-5 sm:px-6">
          {[chart.views.topRated[1], chart.views.topRated[0], chart.views.topRated[2]].map((entry, i) => (
            <div key={entry.anilistId} className="text-center">
              {entry.coverImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img loading="lazy" decoding="async" src={entry.coverImage} alt={`${entry.title} cover`}
                     className={`mx-auto block w-full rounded-lg bg-[#141318] object-cover ${i === 1 ? "aspect-[3/4.4] ring-2 ring-red-400" : "aspect-[3/4]"}`} />
              ) : null}
              <p className="mt-3 text-2xl">{["🥈", "🥇", "🥉"][i]}</p>
              <p className="mt-1 line-clamp-2 text-sm font-black text-white sm:text-base">{entry.title}</p>
              <p className="text-sm font-bold text-zinc-200">{entry.score ?? "—"}% · {entry.popularity.toLocaleString()} lists</p>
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
        blurb="Highest scores on AniList. If your favourite is missing, the crowd has spoken."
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
        id="most-favourited"
        title="Most Favourited"
        blurb={isArchive ? "Not just watched — claimed. AniList favourites at current values (fans kept claiming these after the year ended), raw count." : "Not just watched — claimed. AniList favourites, raw count."}
        entries={chart.views.mostFavourited}
        metric="favourites"
      />
      {!isArchive && (
      <ChartSection
        id="trending"
        title="Trending Now"
        blurb={`AniList trending score${chart.snapshotDate ? `, snapshot ${chart.snapshotDate}` : ""}. Momentum, not merit.`}
        entries={chart.views.trending}
        metric="trending"
      />
      )}
      <ChartSection
        id="hidden-gems"
        title="Hidden Gems"
        blurb="Score 75+ but the crowd has not found them yet. Loved by few, ignored by many."
        entries={chart.views.hiddenGems}
        metric="divergence"
      />
      <div className="mt-12">
        <div className="mt-12"><PollOfWeek /></div>
        <ShareBar title={`Best Anime of ${year} — ranked, argued, settled`} url={`https://aniwatchorder.cc/charts/${year}`} pinImage={`https://aniwatchorder.cc/api/chart-card?year=${year}&view=top-rated&size=pin`} />
      </div>
      {!isArchive && (
      <ChartSection
        id="risers"
        title="Biggest Risers (7d)"
        blurb="Climbing or collapsing? Score movement over the last 7 days, from our daily snapshots."
        entries={chart.views.risers}
        notice={chart.risersNotice}
      />
      )}
    </main>
  );
}
