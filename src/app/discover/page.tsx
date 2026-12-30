import type { Metadata } from "next";
import Link from "next/link";
import { getAiringRail, getYearChart, type ChartEntry } from "@/lib/charts/year-chart";
import { chartYears, currentSeasonInfo, issueNumber, primaryChartYear } from "@/lib/dynamic-date";
import { dailyLaneOrder, weekdayLane } from "@/lib/discover-rotation";
import { dateKey, seededShuffle } from "@/lib/roulette";
import { DiscoverLane, MoodRoulette, MoodTabs, type DiscoverEntry } from "@/components/DiscoverInteractive";
import { ShareBar } from "@/components/ShareBar";
import { FeatureRail } from "@/components/FeatureRail";
import { VibeHero } from "@/components/VibeHero";
import { deriveLibraryShelves, LANE_ACCENTS } from "@/lib/discover-hub";
import { SEO_FRANCHISES } from "@/lib/seo/franchises";
import { DeepFilterLibrary } from "@/components/DeepFilterLibrary";
import { loadLibraryPool } from "@/lib/library-pool";
import { parseLibraryFilters } from "@/lib/discover-library";
import { faqSchema } from "@/lib/seo/answers";

export const revalidate = 300;
const title = "Discover Anime — Mood Lanes, Season Picks, Zero-Homework Starts";
const description = "Find your next anime by mood and genre: trending this season, hidden gems, movie night, start-cold picks with zero prequel debt. Covers, scores, watchlist in one tap.";
export async function generateMetadata({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }): Promise<Metadata> {
  const params = await searchParams;
  const filtered = Object.keys(params).length > 0;
  return { title, description, alternates: { canonical: "/discover" },
    // Filter combinations are shareable, not indexable — canonical
    // alone lets param URLs dilute; noindex,follow keeps links flowing.
    ...(filtered ? { robots: { index: false, follow: true } } : {}),
    openGraph: { title, description, images: [{ url: `/api/chart-card?year=${primaryChartYear()}&view=trending`, width: 1600, height: 900 }] },
    twitter: { card: "summary_large_image", title, description, images: [`/api/chart-card?year=${primaryChartYear()}&view=trending`] } };
}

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
export default async function DiscoverPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const initialFilters = parseLibraryFilters(await searchParams);
  const libraryPool = await loadLibraryPool();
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
    <main className="mx-auto w-full max-w-6xl px-4 py-4 sm:px-6 sm:py-12">
      <p className="issue-header text-[#e63b2e]">Issue #{issueNumber()} — Discover · one door, every lane reshuffles daily</p>
      <h1 className="page-title mt-2 tracking-tight text-[#f2ead9] sm:">Your next obsession starts here</h1>
      <p className="mt-1.5 line-clamp-2 max-w-2xl text-sm text-zinc-400 sm:line-clamp-none">
        Vibe search, mood lanes, library shelves, zero-homework starts and a
        roulette for the indecisive — one page, no duplicate doors, nothing static.
      </p>
      <section aria-label="Direct answer" className="mt-5 max-w-3xl rounded-lg border-2 border-[#f2ead9]/25 bg-white/[0.03] p-5">
        <p className="text-base leading-7 text-zinc-200">
          What should you watch next? Filter the library below by type, genre, rating, year, season,
          status and length — {libraryPool.length.toLocaleString()} titles in our AniList snapshot +
          2010–today archive pool (not all of AniList), endless cards, shareable filter links. Prefer a mood? The lanes reshuffle daily, and
          vibe search takes plain English like &ldquo;cozy fantasy with cooking&rdquo;.
        </p>
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema([
        { q: "What anime should I watch next?", a: "Filter the deep-filter library on this page by genre, type, rating, year and season, or describe a vibe in plain English and let vibe search match verified AniList tags. Mood lanes and hidden gems reshuffle daily so the answer never goes stale." },
        { q: "How do I find anime by genre, year and rating?", a: "Use the deep-filter library: type (TV, movie, ONA, OVA), genre, minimum AniList rating, year, season and sort order. Every filter combination is a shareable URL, and cards keep loading endlessly as you scroll." },
        { q: "What are some short finished anime with no filler?", a: "Movies and TV shorts rated 75%+ are collected on the short & finished page; standalone titles with zero filler homework live on the zero-filler page. Both rank by AniList score and refresh from daily snapshots." },
      ])) }} />
      <VibeHero />
      <div className="mt-5 sm:mt-8"><FeatureRail /></div>
      <div className="relative mt-6">
      <nav aria-label="Discover sections" className="relative z-40 flex sm:sticky sm:top-[72px] h-[52px] flex-nowrap items-center gap-2 overflow-x-auto whitespace-nowrap border-y border-white/10 bg-transparent px-1 pr-16 [mask-image:linear-gradient(to_right,black_86%,transparent)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:pr-1 sm:[mask-image:none]">
        {[["Roulette", "#roulette", "#f472b6"], ["Airing now", "#airing", "#a3e635"], ["Mood lanes", "#mood", "#38bdf8"], ["Start cold", "#start-cold", "#22d3ee"], ["Deep filters", "#deep-library", "#38bdf8"], ["The shelves", "#library", "#a3e635"]].map(([label, href, color]) => (
          <a key={href} href={href} style={{ borderColor: color, color }} className="inline-flex min-h-[44px] items-center rounded-md border-2 px-4 font-mono text-xs font-bold uppercase tracking-wide">{label}</a>
        ))}
      </nav>
      <span aria-hidden className="pointer-events-none absolute right-1 top-1/2 z-50 -translate-y-1/2 rounded-md border-2 border-[#f2ead9]/60 bg-[#0e0e10] px-2 py-1 font-mono text-xs font-bold uppercase tracking-wide text-[#f2ead9] sm:hidden">Scroll →</span>
      </div>
      <div id="roulette" className="scroll-mt-20 sm:scroll-mt-[124px]"><MoodRoulette pool={roulettePool} /></div>
      <div id="airing" className="scroll-mt-20 sm:scroll-mt-[124px]">
      {airingEntries.length > 0 ? (
        <DiscoverLane heading="Airing now — dropping next" blurb="Soonest next episodes from the daily snapshot. Countdowns on every card." entries={airingEntries} accent={LANE_ACCENTS.airing} />
      ) : (
        <section className="mt-14"><h2 className={`section-title ${LANE_ACCENTS.airing.heading}`}>Airing now</h2>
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
      <section id="deep-library" className="mt-14 scroll-mt-20 sm:scroll-mt-[124px]">
        <span aria-hidden className="mono-stamp border-[#38bdf8] bg-[#38bdf8] text-black">LIBRARY</span>
        <h2 className="section-title mt-2 text-white">Filter by type, genre, rating, year — endless cards</h2>
        <p className="mt-1 max-w-2xl text-sm text-zinc-400">
          The original Discovery Library filters, restored inside Discover: every title in our snapshot + archive pool —
          a curated pool, not the full AniList catalogue. Set filters, copy the URL, send your exact shortlist to a friend.
        </p>
        <div className="mt-5"><DeepFilterLibrary entries={libraryPool} initial={initialFilters} /></div>
        <nav aria-label="More ways to find your next anime" className="mt-10 flex flex-wrap gap-2">
          {[["Short & finished", "/discover/short-finished"], ["Zero-filler homework", "/discover/zero-filler"], ["Hidden gems", "/discover/hidden-gems"], ["Finished Fate? Next", "/similar/fate-series"], ["Finished AoT? Next", "/similar/attack-on-titan"], ["All watch orders", "/watch-order"]].map(([label, href]) => (
            <Link key={href} href={href} className="inline-flex min-h-[44px] items-center rounded-md border-2 border-white/20 px-4 font-mono text-xs font-bold uppercase tracking-wide text-zinc-200 hover:border-white/50">{label}</Link>
          ))}
        </nav>
      </section>
      <section id="library" className="paper-band mt-14 scroll-mt-20 px-4 py-10 sm:scroll-mt-[124px] sm:px-6">
        <h2 className="section-title">The shelves</h2>
        <p className="mt-1 text-sm text-zinc-400">The original Discovery Library, restored in full — airing, trending, hidden gems, gateway, movie night and archive classics, re-dealt daily.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <a href="#deep-library" className="btn-signal">Deep filters + full library ↓</a>
          <Link href="/watchlist" className="btn-outline">Your list shapes these shelves →</Link>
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
