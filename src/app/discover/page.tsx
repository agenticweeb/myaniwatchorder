import type { Metadata } from "next";
import Link from "next/link";
import { getYearChart, type ChartEntry } from "@/lib/charts/year-chart";
import { chartYears, currentSeasonInfo, primaryChartYear } from "@/lib/dynamic-date";
import { ShareBar } from "@/components/ShareBar";
import { WatchlistButton } from "@/components/WatchlistButton";
import { SEO_FRANCHISES } from "@/lib/seo/franchises";

export const revalidate = 3600;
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

function Lane({ heading, blurb, entries, href }: { heading: string; blurb: string; entries: ChartEntry[]; href?: string }) {
  if (entries.length === 0) return null;
  return (
    <section className="mt-12">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h2 className="text-2xl font-black text-white">{heading}</h2>
        <p className="mt-1 text-sm text-zinc-400">{blurb}</p></div>
        {href ? <Link href={href} className="text-sm font-bold text-amber-400 hover:text-amber-300">More →</Link> : null}
      </div>
      <ol className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {entries.slice(0, 6).map((e) => {
          const guide = SEO_FRANCHISES.find((f) => f.anilistId === e.anilistId || f.slug === e.slug);
          const href = guide ? `/watch-order/${guide.slug}` : `https://anilist.co/anime/${e.anilistId}`;
          const external = !guide;
          return (
          <li key={e.anilistId} className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">
            <a href={href} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})} className="block">
              {e.coverImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={e.coverImage} alt={`${e.title} cover`} loading="lazy" className="aspect-[3/4] w-full object-cover" />
              ) : <div aria-hidden className="flex aspect-[3/4] items-center justify-center bg-[#141318] text-3xl font-black text-amber-400/70">{e.title.slice(0,1)}</div>}
            </a>
            <div className="p-3">
              <p className="text-xs font-black text-amber-400">{e.score ?? "—"}% · {e.genres.slice(0,2).join(" / ")}</p>
              <a href={href} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                 className="mt-0.5 line-clamp-2 block text-sm font-bold leading-snug text-white hover:text-amber-300">{e.title}</a>
              <p className="mt-0.5 text-[11px] font-bold text-zinc-500">{guide ? "Watch order →" : "AniList ↗"}</p>
              <div className="mt-2"><WatchlistButton slug={guide?.slug ?? e.slug} anilistId={e.anilistId} title={e.title} coverImage={e.coverImage ?? undefined} /></div>
            </div>
          </li>
          );
        })}
      </ol>
    </section>
  );
}

/** Discover: the sales pitch with a real URL. Mood/genre/season lanes
 *  from the daily snapshot (rolls over by itself), plus the interactive
 *  vibe shelves on the homepage tab for live filtering. */
export default async function DiscoverPage() {
  const years = chartYears();
  const charts = await Promise.all(years.map((y) => getYearChart(y).catch(() => null)));
  // Full snapshot pool (every tracked title), not just view top-20s.
  const pool = new Map<number, ChartEntry>();
  for (const c of charts) if (c) for (const e of c.entries) if (!pool.has(e.anilistId)) pool.set(e.anilistId, e);
  const all = [...pool.values()];
  const season = currentSeasonInfo();
  const primary = charts[years.indexOf(primaryChartYear())] ?? charts[0];
  const byGenre = (genres: string[]) => all.filter((e) => e.genres.some((g) => genres.includes(g)))
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0) || b.popularity - a.popularity);
  // Lanes claim entries in order: no title repeats across lanes.
  const seen = new Set<number>();
  const claim = (entries: ChartEntry[], limit = 6) => {
    const picked: ChartEntry[] = [];
    for (const e of entries) {
      if (picked.length >= limit) break;
      if (seen.has(e.anilistId)) continue;
      seen.add(e.anilistId); picked.push(e);
    }
    return picked;
  };
  const seasonEntries = claim(all
    .filter((e) => e.season === season.season && e.seasonYear === season.seasonYear)
    .sort((a, b) => b.popularity - a.popularity));
  const startColdEntries = claim(primary?.views.nonSequel ?? []);
  const gemEntries = claim(primary?.views.hiddenGems ?? []);
  const moodLanes = MOODS.map((m) => ({ ...m, entries: claim(byGenre(m.genres)) }))
    .filter((m) => m.entries.length > 0);
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <p className="text-xs font-black uppercase tracking-[0.25em] text-amber-400">Discover</p>
      <h1 className="mt-1 text-4xl font-black text-white">Your next obsession, by mood</h1>
      <p className="mt-2 max-w-2xl text-sm text-zinc-400">
        No endless scroll, no fake scores. Pick a mood, steal a pick, save it
        to your watchlist. Want live filters and vibe search?{" "}
        <Link href="/?tab=discover" className="font-bold text-amber-300 hover:text-amber-200">Open the interactive shelves →</Link>
      </p>
      <nav aria-label="Mood lanes" className="mt-6 flex flex-wrap gap-2">
        {moodLanes.map((m) => (
          <a key={m.label} href={`#${m.label.toLowerCase().replace(/[^a-z]+/g, "-")}`}
             className="inline-flex min-h-[44px] items-center rounded-full border border-white/15 px-4 text-sm font-bold text-zinc-200 hover:border-amber-400/60 hover:text-amber-300">
            {m.emoji} {m.label}
          </a>
        ))}
        <Link href="/start-cold" className="inline-flex min-h-[44px] items-center rounded-full bg-amber-400 px-4 text-sm font-black text-black hover:bg-amber-300">🧊 Zero homework</Link>
      </nav>
      <Lane heading={`${season.label} ${season.seasonYear}: everyone will argue about these`}
        blurb="Most-wanted this season, ranked by AniList list adds." href={`/season/${season.slug}`}
        entries={seasonEntries} />
      <Lane heading="Start cold tonight" blurb="Episode 1 is the beginning. No prequel debt." href="/start-cold"
        entries={startColdEntries} />
      <Lane heading="Hidden gems" blurb="Loved by few, ignored by the crowd — for now." href={`/charts/${primaryChartYear()}`}
        entries={gemEntries} />
      {moodLanes.map((m) => (
        <div key={m.label} id={m.label.toLowerCase().replace(/[^a-z]+/g, "-")} className="scroll-mt-24">
          <Lane heading={`${m.emoji} ${m.label}`} blurb={m.blurb} entries={m.entries} />
        </div>
      ))}
      <div className="mt-14"><ShareBar title="Discover anime by mood — MyAniWatchOrder" url="https://aniwatchorder.cc/discover" /></div>
    </main>
  );
}
