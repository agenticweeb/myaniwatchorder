import type { Metadata } from "next";
import Link from "next/link";
import { getYearChart, type ChartEntry } from "@/lib/charts/year-chart";
import { chartYears, currentSeasonInfo, primaryChartYear } from "@/lib/dynamic-date";
import { dailyLaneOrder, weekdayLane } from "@/lib/discover-rotation";
import { dateKey, seededShuffle } from "@/lib/roulette";
import { DiscoverLane, MoodRoulette, type DiscoverEntry } from "@/components/DiscoverInteractive";
import { ShareBar } from "@/components/ShareBar";
import { VibeHero } from "@/components/VibeHero";
import { deriveLibraryShelves } from "@/lib/discover-hub";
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
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <p className="text-xs font-black uppercase tracking-[0.25em] text-zinc-400">Discover · one door, every lane reshuffles daily</p>
      <h1 className="mt-1 text-4xl font-black text-white">Your next obsession starts here</h1>
      <p className="mt-2 max-w-2xl text-sm text-zinc-400">
        Vibe search, mood lanes, library shelves, zero-homework starts and a
        roulette for the indecisive — one page, no duplicate doors, nothing static.
      </p>
      <VibeHero />
      <nav aria-label="Discover sections" className="relative z-40 -mx-4 mt-6 flex sm:sticky sm:top-16 h-[52px] flex-nowrap items-center gap-2 overflow-x-auto whitespace-nowrap border-y border-white/10 bg-black/90 px-4 backdrop-blur sm:-mx-6 sm:px-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {[["🎰 Roulette", "#roulette"], ["🎭 Mood lanes", "#mood"], ["🧊 Start cold", "#start-cold"], ["📚 The shelves", "#library"]].map(([label, href]) => (
          <a key={href} href={href} className="inline-flex min-h-[44px] items-center rounded-full border border-white/15 px-4 text-sm font-bold text-zinc-200 hover:border-white/40 hover:text-white">{label}</a>
        ))}
        <span aria-hidden className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-black to-transparent sm:hidden" />
      </nav>
      <div id="roulette" className="scroll-mt-20 sm:scroll-mt-[124px]"><MoodRoulette pool={roulettePool} /></div>
      <div id="mood" className="scroll-mt-20 sm:scroll-mt-[124px]">
      <nav aria-label="Mood lanes" className="mt-6 flex flex-wrap gap-2">
        {moodLanes.map((m) => (
          <a key={m.label} href={`#${m.label.toLowerCase().replace(/[^a-z]+/g, "-")}`}
             className="inline-flex min-h-[44px] items-center rounded-full border border-white/15 px-4 text-sm font-bold text-zinc-200 hover:border-white/40 hover:text-white">
            {m.emoji} {m.label}
          </a>
        ))}
      </nav>
      <DiscoverLane heading={`${weekday.emoji} ${weekday.label}`}
        blurb={`${weekday.blurb} A different mood leads every weekday.`}
        entries={weekdayEntries} />
      <DiscoverLane heading={`${season.label} ${season.seasonYear}: everyone will argue about these`}
        blurb="Most-wanted this season, ranked by AniList list adds." href={`/season/${season.slug}`}
        entries={seasonEntries} />
      <div id="start-cold" className="scroll-mt-20 sm:scroll-mt-[124px]"><DiscoverLane heading="Start cold tonight" blurb="Episode 1 is the beginning. No prequel debt." href="/start-cold"
        entries={startColdEntries} /></div>
      <DiscoverLane heading="Hidden gems" blurb="Loved by few, ignored by the crowd — for now." href={`/charts/${primaryChartYear()}`}
        entries={gemEntries} />
      {moodLanes.map((m) => (
        <div key={m.label} id={m.label.toLowerCase().replace(/[^a-z]+/g, "-")} className="scroll-mt-20 sm:scroll-mt-[124px]">
          <DiscoverLane heading={`${m.emoji} ${m.label}`} blurb={m.blurb} entries={m.entries} />
        </div>
      ))}
      </div>
      <section id="library" className="scroll-mt-20 sm:scroll-mt-[124px]">
        <h2 className="mt-14 text-2xl font-black text-white">📚 The shelves</h2>
        <p className="mt-1 text-sm text-zinc-400">The old Discovery Library, living here now — trending, gateway, movie night and archive classics, re-dealt daily. Deep filters live on the homepage <Link href="/?tab=discover" className="font-bold text-white underline underline-offset-4">Library Shelves tab</Link>.</p>
        {libraryShelves.map((shelf) => (
          <DiscoverLane key={shelf.id} heading={shelf.heading} blurb={shelf.blurb} entries={shelf.entries} />
        ))}
      </section>
      <div className="mt-14"><ShareBar title="Discover anime by mood — MyAniWatchOrder" url="https://aniwatchorder.cc/discover" /></div>
    </main>
  );
}
