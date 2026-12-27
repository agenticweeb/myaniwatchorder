import type { Metadata } from "next";
import Link from "next/link";
import { getAiringRail, getYearChart, type ChartEntry } from "@/lib/charts/year-chart";
import { chartYears, currentSeasonInfo, primaryChartYear } from "@/lib/dynamic-date";
import { dailyLaneOrder, weekdayLane } from "@/lib/discover-rotation";
import { dateKey, seededShuffle } from "@/lib/roulette";
import { DiscoverLane, MoodRoulette, MoodTabs, type DiscoverEntry } from "@/components/DiscoverInteractive";
import { ShareBar } from "@/components/ShareBar";
import { VibeHero } from "@/components/VibeHero";
import { deriveLibraryShelves, LANE_ACCENTS } from "@/lib/discover-hub";
import { SEO_FRANCHISES } from "@/lib/seo/franchises";

export const revalidate = 300;
const title = "Discover Anime — Mood Lanes, Season Picks, Zero-Homework Starts";
const description = "Find your next anime by mood and genre: trending this season, hidden gems, movie night, start-cold picks with zero prequel debt. Covers, scores, watchlist in one tap.";
export const metadata: Metadata = { title, description, alternates: { canonical: "/discover" },
  openGraph: { title, description, images: [{ url: `/api/chart-card?year=${primaryChartYear()}&view=trending`, width: 1600, height: 900 }] },
  twitter: { card: "summary_large_image", title, description, images: [`/api/chart-card?year=${primaryChartYear()}&view=trending`] } };

const MOODS: { label: string; emoji: string; genres: string[]; blurb: string; accent: (typeof LANE_ACCENTS)[string] }[] = [
  { label: "Cry properly", accent: LANE_ACCENTS.cry, emoji: "😭", genres: ["Drama", "Romance"], blurb: "Feelings first, plot armour last." },
  { label: "Hype and fights", accent: LANE_ACCENTS.hype, emoji: "🔥", genres: ["Action"], blurb: "Sakuga, rivalries, episode-ending cliffhangers." },
  { label: "Brain on", accent: LANE_ACCENTS.brain, emoji: "🧠", genres: ["Psychological", "Mystery", "Thriller"], blurb: "Twists you will argue about at 2am." },
  { label: "Cozy reset", accent: LANE_ACCENTS.cozy, emoji: "🍵", genres: ["Slice of Life", "Comedy"], blurb: "Low stakes, warm cast, zero homework." },
  { label: "Weird worlds", accent: LANE_ACCENTS.weird, emoji: "🌀", genres: ["Sci-Fi", "Fantasy", "Supernatural"], blurb: "Strange rules, bigger payoffs." },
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
    // Daily-seeded lane rotation: same order for everyone today,
  // a different front door tomorrow. Mood anchors stay stable.
  const moodLanes = dailyLaneOrder(MOODS, now)
    .map((m) => ({ ...m, entries: claim(seededShuffle(byGenre(m.genres).slice(0, 36), `mood:${m.label}:${dateKey(now)}`)) }))
    .filter((m) => m.entries.length > 0);
  // Mood Roulette pool: strong snapshot titles, daily-seeded deal so
  // the SSR hero is today's pull, rerolls go client-side.
  const archiveCharts = await Promise.all([2012, 2015, 2019, 2022].map((y) => getYearChart(y).catch(() => null)));
  const classics = archiveCharts.flatMap((c) => c?.entries ?? []);
  const libraryShelves = deriveLibraryShelves(all, classics, now, 12, seen)
    .map((shelf) => ({ ...shelf, entries: shelf.entries.map(toEntry) }))
    .filter((shelf) => shelf.entries.length > 0);
  const roulettePool = seededShuffle(
    all.filter((e) => (e.score ?? 0) >= 70).sort((a, b) => b.popularity - a.popularity).slice(0, 80).map(toEntry),
    `mood-roulette:${dateKey(now)}`
  );
  const airing = await getAiringRail(12).catch(() => []);
  const airingEntries: DiscoverEntry[] = airing.map((a) => {
    const guide = SEO_FRANCHISES.find((f) => f.anilistId === a.anilistId);
    const match = pool.get(a.anilistId);
    return { anilistId: a.anilistId, slug: match?.slug ?? String(a.anilistId), title: a.title,
      coverImage: a.coverImage || null, score: match?.score ?? null, genres: match?.genres ?? [],
      guideSlug: guide?.slug ?? null, note: `Ep ${a.episode} in ${a.countdown}` };
  });
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
      <p className="text-xs font-black uppercase tracking-[0.25em] text-zinc-400">Discover · one door, every lane reshuffles daily</p>
      <h1 className="page-title mt-2 font-black tracking-tight text-[#f4efe6] sm:">Your next obsession starts here</h1>
      <p className="mt-2 max-w-2xl text-sm text-zinc-400">
        Vibe search, mood lanes, library shelves, zero-homework starts and a
        roulette for the indecisive — one page, no duplicate doors, nothing static.
      </p>
      <VibeHero />
      <nav aria-label="Discover sections" className="relative z-40 mt-6 flex sm:sticky sm:top-[72px] h-[52px] flex-nowrap items-center gap-2 overflow-x-auto whitespace-nowrap border-y border-white/10 bg-transparent px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {[["Roulette", "#roulette"], ["Airing now", "#airing"], ["Mood lanes", "#mood"], ["Start cold", "#start-cold"], ["The shelves", "#library"]].map(([label, href]) => (
          <a key={href} href={href} className="inline-flex min-h-[44px] items-center rounded-full border border-white/15 px-4 text-sm font-bold text-zinc-200 hover:border-white/40 hover:text-white">{label}</a>
        ))}
        <span aria-hidden className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-black to-transparent sm:hidden" />
      </nav>
      <div id="roulette" className="scroll-mt-20 sm:scroll-mt-[124px]"><MoodRoulette pool={roulettePool} /></div>
      <div id="airing" className="scroll-mt-20 sm:scroll-mt-[124px]">
      {airingEntries.length > 0 ? (
        <DiscoverLane heading="📺 Airing now — dropping next" blurb="Soonest next episodes from the daily snapshot. Countdowns on every card." entries={airingEntries} accent={LANE_ACCENTS.airing} />
      ) : (
        <section className="mt-14"><h2 className={`section-title ${LANE_ACCENTS.airing.heading}`}>📺 Airing now</h2>
        <p className="mt-1 text-sm text-zinc-400">Collecting airing times from the daily snapshot — check the homepage <Link href="/" className="font-bold text-white underline underline-offset-4">Dropping next rail</Link> meanwhile.</p></section>
      )}
      </div>
      <div id="mood" className="scroll-mt-20 sm:scroll-mt-[124px]">
      <DiscoverLane heading={weekday.label}
        blurb={`${weekday.blurb} A different mood leads every weekday.`}
        entries={weekdayEntries} accent={LANE_ACCENTS.season} />
      <DiscoverLane heading={`${season.label} ${season.seasonYear}: everyone will argue about these`}
        blurb="Most-wanted this season, ranked by AniList list adds." href={`/season/${season.slug}`}
        entries={seasonEntries} accent={LANE_ACCENTS.season} />
      <div id="start-cold" className="scroll-mt-20 sm:scroll-mt-[124px]"><DiscoverLane heading="Start cold tonight" blurb="Episode 1 is the beginning. No prequel debt." href="/start-cold"
        entries={startColdEntries} accent={LANE_ACCENTS["start-cold"]} /></div>
      <MoodTabs lanes={moodLanes} />
      </div>
      <section id="library" className="scroll-mt-20 sm:scroll-mt-[124px]">
        <h2 className="mt-14 text-2xl font-black text-white">The shelves</h2>
        <p className="mt-1 text-sm text-zinc-400">The original Discovery Library, restored in full — airing, trending, hidden gems, gateway, movie night and archive classics, re-dealt daily.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href="/?tab=discover" className="inline-flex min-h-[48px] items-center rounded-full bg-white px-5 text-sm font-black text-black hover:bg-zinc-200">Deep filters + full library →</Link>
          <Link href="/watchlist" className="inline-flex min-h-[48px] items-center rounded-full border border-white/25 px-5 text-sm font-black text-white hover:border-white/60">Your list shapes these shelves →</Link>
        </div>
        <p className="mt-2 text-xs text-zinc-500">Personalized picks: titles on your watchlist get badged and sink in shuffles. No account needed — your list lives on this device / your account.</p>
        {libraryShelves.map((shelf) => (
          <DiscoverLane key={shelf.id} heading={shelf.heading} blurb={shelf.blurb} entries={shelf.entries} variant="compact" accent={LANE_ACCENTS[shelf.id]} />
        ))}
      </section>
      <div className="mt-14"><ShareBar title="Discover anime by mood — MyAniWatchOrder" url="https://aniwatchorder.cc/discover" /></div>
    </main>
  );
}
