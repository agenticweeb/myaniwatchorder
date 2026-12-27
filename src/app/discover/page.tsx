import type { Metadata } from "next";
import Link from "next/link";
import { getYearChart, type ChartEntry } from "@/lib/charts/year-chart";
import { chartYears, currentSeasonInfo, primaryChartYear } from "@/lib/dynamic-date";
import { dailyLaneOrder, weekdayLane } from "@/lib/discover-rotation";
import { dateKey, seededShuffle } from "@/lib/roulette";
import { DiscoverLane, MoodRoulette, type DiscoverEntry } from "@/components/DiscoverInteractive";
import { ShareBar } from "@/components/ShareBar";
import { SEO_FRANCHISES } from "@/lib/seo/franchises";

export const revalidate = 300;
const title = "Discover Anime — Mood Lanes, Season Picks, Zero-Homework Starts";
const description = "Find your next anime by mood and genre: trending this season, hidden gems, movie night, start-cold picks with zero prequel debt. Covers, scores, watchlist in one tap.";
export const metadata: Metadata = { title, description, alternates: { canonical: "/discover" },
  openGraph: { title, description, images: [{ url: `/api/chart-card?year=${primaryChartYear()}&view=trending`, width: 1600, height: 900 }] },
  twitter: { card: "summary_large_image", title, description, images: [`/api/chart-card?year=${primaryChartYear()}&view=trending`] } };

const MOODS: { label: string; emoji: string; genres: string[]; blurb: string }[] = [
  { label: "Cry properly", emoji: "😭", genres: ["Drama", "Romance"], blurb: "Feelings first, plot armour last." },
  { label: "Hype and fights", emoji: "🔥", genres: ["Action"], blurb: "Sakuga, rivalries, episode-ending cliffhangers." },
  { label: "Brain on", emoji: "🧠", genres: ["Psychological", "Mystery", "Thriller"], blurb: "Twists you will argue about at 2am." },
  { label: "Cozy reset", emoji: "🍵", genres: ["Slice of Life", "Comedy"], blurb: "Low stakes, warm cast, zero homework." },
  { label: "Weird worlds", emoji: "🌀", genres: ["Sci-Fi", "Fantasy", "Supernatural"], blurb: "Strange rules, bigger payoffs." },
];

function toEntry(e: ChartEntry): DiscoverEntry {
  const guide = SEO_FRANCHISES.find((f) => f.anilistId === e.anilistId || f.slug === e.slug);
  return {
    anilistId: e.anilistId, slug: e.slug, title: e.title,
    coverImage: e.coverImage || null, score: e.score,
    genres: e.genres, guideSlug: guide?.slug ?? null,
  };
}

/** Discover, anti-static edition: lane order rotates daily by UTC
 *  date seed (SSR, crawlable), a weekday mood lane leads, Mood
 *  Roulette deals one pick, and every lane shuffles client-side
 *  with escalating roasts. Watchlisted titles get badged and sink
 *  in shuffles instead of being re-sold to you. */
export default async function DiscoverPage() {
  const now = new Date();
  const years = chartYears();
  const charts = await Promise.all(years.map((y) => getYearChart(y).catch(() => null)));
  const pool = new Map<number, ChartEntry>();
  for (const c of charts) if (c) for (const e of c.entries) if (!pool.has(e.anilistId)) pool.set(e.anilistId, e);
  const all = [...pool.values()];
  const season = currentSeasonInfo();
  const primary = charts[years.indexOf(primaryChartYear())] ?? charts[0];
  const byGenre = (genres: string[]) => all.filter((e) => e.genres.some((g) => genres.includes(g)))
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0) || b.popularity - a.popularity);
  // Lanes claim entries in order: no title repeats across lanes.
  // Claim 12 per lane so the client shuffle has fresh cards to deal.
  const seen = new Set<number>();
  const claim = (entries: ChartEntry[], limit = 12) => {
    const picked: ChartEntry[] = [];
    for (const e of entries) {
      if (picked.length >= limit) break;
      if (seen.has(e.anilistId)) continue;
      seen.add(e.anilistId); picked.push(e);
    }
    return picked.map(toEntry);
  };
  const weekday = weekdayLane(now);
  const weekdayEntries = claim(byGenre(weekday.genres));
  const seasonEntries = claim(all
    .filter((e) => e.season === season.season && e.seasonYear === season.seasonYear)
    .sort((a, b) => b.popularity - a.popularity));
  const startColdEntries = claim(primary?.views.nonSequel ?? []);
  const gemEntries = claim(primary?.views.hiddenGems ?? []);
  // Daily-seeded lane rotation: same order for everyone today,
  // a different front door tomorrow. Mood anchors stay stable.
  const moodLanes = dailyLaneOrder(MOODS, now)
    .map((m) => ({ ...m, entries: claim(byGenre(m.genres)) }))
    .filter((m) => m.entries.length > 0);
  // Mood Roulette pool: strong snapshot titles, daily-seeded deal so
  // the SSR hero is today's pull, rerolls go client-side.
  const roulettePool = seededShuffle(
    all.filter((e) => (e.score ?? 0) >= 70).sort((a, b) => b.popularity - a.popularity).slice(0, 80).map(toEntry),
    `mood-roulette:${dateKey(now)}`
  );
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <p className="text-xs font-black uppercase tracking-[0.25em] text-amber-400">Discover · lanes reshuffle daily</p>
      <h1 className="mt-1 text-4xl font-black text-white">Your next obsession, by mood</h1>
      <p className="mt-2 max-w-2xl text-sm text-zinc-400">
        No endless scroll, no fake scores. Pick a mood, steal a pick, save it
        to your watchlist. Lane order rotates every day and every lane shuffles —
        this page refuses to go stale. Want live filters and vibe search?{" "}
        <Link href="/?tab=discover" className="font-bold text-amber-300 hover:text-amber-200">Open the interactive shelves →</Link>
      </p>
      <MoodRoulette pool={roulettePool} />
      <nav aria-label="Mood lanes" className="mt-6 flex flex-wrap gap-2">
        {moodLanes.map((m) => (
          <a key={m.label} href={`#${m.label.toLowerCase().replace(/[^a-z]+/g, "-")}`}
             className="inline-flex min-h-[44px] items-center rounded-full border border-white/15 px-4 text-sm font-bold text-zinc-200 hover:border-amber-400/60 hover:text-amber-300">
            {m.emoji} {m.label}
          </a>
        ))}
        <Link href="/start-cold" className="inline-flex min-h-[44px] items-center rounded-full bg-amber-400 px-4 text-sm font-black text-black hover:bg-amber-300">🧊 Zero homework</Link>
        <Link href="/play" className="inline-flex min-h-[44px] items-center rounded-full border border-red-400/50 px-4 text-sm font-black text-red-300 hover:bg-red-400/10">🎰 Play filler games</Link>
      </nav>
      <DiscoverLane heading={`${weekday.emoji} ${weekday.label}`}
        blurb={`${weekday.blurb} A different mood leads every weekday.`}
        entries={weekdayEntries} />
      <DiscoverLane heading={`${season.label} ${season.seasonYear}: everyone will argue about these`}
        blurb="Most-wanted this season, ranked by AniList list adds." href={`/season/${season.slug}`}
        entries={seasonEntries} />
      <DiscoverLane heading="Start cold tonight" blurb="Episode 1 is the beginning. No prequel debt." href="/start-cold"
        entries={startColdEntries} />
      <DiscoverLane heading="Hidden gems" blurb="Loved by few, ignored by the crowd — for now." href={`/charts/${primaryChartYear()}`}
        entries={gemEntries} />
      {moodLanes.map((m) => (
        <div key={m.label} id={m.label.toLowerCase().replace(/[^a-z]+/g, "-")} className="scroll-mt-24">
          <DiscoverLane heading={`${m.emoji} ${m.label}`} blurb={m.blurb} entries={m.entries} />
        </div>
      ))}
      <div className="mt-14"><ShareBar title="Discover anime by mood — MyAniWatchOrder" url="https://aniwatchorder.cc/discover" /></div>
    </main>
  );
}
