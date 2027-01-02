import type { Metadata } from "next";
import Link from "next/link";

import { getNews, relativeTime, CATEGORY_LABELS, pickHomepageNews } from "@/lib/news";
import { currentSeasonInfo } from "@/lib/dynamic-date";
import { EpisodeMap } from "@/components/EpisodeMap";
import { getAiringRail } from "@/lib/charts/year-chart";
import { AiringRail } from "@/components/AiringRail";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://aniwatchorder.cc";

export const metadata: Metadata = {
  alternates: { canonical: siteUrl },
};

export const revalidate = 1800;

// Design A franchise chips: real guides, one swipeable row on phone.
const FRANCHISE_CHIPS = [
  { label: "Fate", href: "/watch-order/fate-series" },
  { label: "Monogatari", href: "/watch-order/monogatari-series" },
  { label: "Gundam", href: "/watch-order/gundam-uc" },
  { label: "Steins;Gate", href: "/watch-order/steins-gate" },
  { label: "One Piece", href: "/watch-order/one-piece" },
  { label: "Bleach", href: "/watch-order/bleach" },
] as const;

/** AniList season start date for the countdown line. currentSeasonInfo
 *  exposes nextSeason/nextSeasonYear/daysToNext but not the date itself,
 *  so derive it here: Winter starts Dec 1 of the previous calendar year,
 *  Spring Mar 1, Summer Jun 1, Fall Sep 1 (UTC, matching dynamic-date). */
function nextSeasonStartDate(
  nextSeason: ReturnType<typeof currentSeasonInfo>["nextSeason"],
  nextSeasonYear: number,
): Date {
  switch (nextSeason) {
    case "WINTER": return new Date(Date.UTC(nextSeasonYear - 1, 11, 1));
    case "SPRING": return new Date(Date.UTC(nextSeasonYear, 2, 1));
    case "SUMMER": return new Date(Date.UTC(nextSeasonYear, 5, 1));
    case "FALL": return new Date(Date.UTC(nextSeasonYear, 8, 1));
  }
}

export default async function Page() {
  const newsItems = pickHomepageNews(getNews().items, 3);
  const seasonInfo = currentSeasonInfo();
  const nextSeasonStart = new Intl.DateTimeFormat("en-GB", {
    day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
  }).format(nextSeasonStartDate(seasonInfo.nextSeason, seasonInfo.nextSeasonYear));
  const airingRail = await getAiringRail(12).catch(() => []);

  return (
    <main className="min-h-dvh relative flex flex-col bg-[#FFFDF7] text-[#1A1714]">
      <section className="w-full bg-[#FFFDF7] text-[#1A1714]">
        <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 sm:py-12">
          <h1 className="font-headline max-w-[15ch] text-[38px] font-bold leading-[1.04] text-[#1A1714] normal-case sm:text-[68px]">
            Skip the{" "}
            <span className="relative whitespace-nowrap after:absolute after:left-[-2px] after:right-[-2px] after:top-[57%] after:h-1 after:bg-[#D92B1F] after:content-[''] motion-safe:after:-rotate-1">
              filler
            </span>
            .
          </h1>
          <p className="mt-4 text-lg leading-relaxed text-[#1A1714] sm:text-xl">
            Get the watch order and what to skip.
          </p>

          {/* Plain GET form into /search: matching guide opens directly,
              otherwise Discover results. */}
          <form
            action="/search"
            method="get"
            role="search"
            className="mt-6 flex max-w-[760px] border-[3px] border-[#1A1714] bg-white shadow-[6px_6px_0_#1A1714] focus-within:outline-solid focus-within:outline-[3px] focus-within:outline-offset-[3px] focus-within:outline-[#2456C8] sm:mt-8"
          >
            <label htmlFor="home-search" className="sr-only">
              Search an anime
            </label>
            <input
              id="home-search"
              name="q"
              type="search"
              autoComplete="off"
              placeholder="Search an anime…"
              className="min-h-[56px] min-w-0 flex-1 bg-transparent px-4 text-lg text-[#1A1714] placeholder:text-[#5c554b] focus:outline-none sm:px-5 sm:text-xl"
            />
            <button
              type="submit"
              className="min-h-[56px] shrink-0 cursor-pointer bg-[#D92B1F] px-5 text-lg font-bold text-white transition-colors hover:bg-[#B71F15] focus-visible:outline-solid focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#2456C8] motion-reduce:transition-none sm:px-7"
            >
              Search
            </button>
          </form>

          <nav aria-label="Popular franchise guides" className="mt-5">
            <ul className="flex flex-nowrap snap-x snap-mandatory gap-2.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:px-0">
              {FRANCHISE_CHIPS.map((chip) => (
                <li key={chip.href} className="shrink-0 snap-start">
                  <Link
                    href={chip.href}
                    className="inline-flex min-h-[44px] items-center whitespace-nowrap border-2 border-[#1A1714] bg-white px-4 font-semibold text-[#1A1714] transition-colors hover:border-[#D92B1F] hover:text-[#D92B1F] focus-visible:outline-solid focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#2456C8] motion-reduce:transition-none"
                  >
                    {chip.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <EpisodeMap />

          <p className="mt-8 border-t border-[#E4DCCB] pt-5 text-base text-[#1A1714] sm:text-lg">
            <span className="tabular-nums font-bold">{seasonInfo.daysToNext}</span>{" "}
            day{seasonInfo.daysToNext === 1 ? "" : "s"} until AniList&apos;s{" "}
            {seasonInfo.nextLabel.toLowerCase()} season (
            <time dateTime={nextSeasonStartDate(seasonInfo.nextSeason, seasonInfo.nextSeasonYear).toISOString().slice(0, 10)} className="tabular-nums font-bold">
              {nextSeasonStart.replace(/ \d{4}$/, "")}
            </time>
            ).{" "}
            <Link
              href={`/season/${seasonInfo.nextSlug}`}
              className="inline-flex min-h-[44px] items-center font-semibold text-[#2456C8] underline decoration-[#D92B1F] decoration-[3px] underline-offset-4 focus-visible:outline-solid focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#2456C8]"
            >
              See the {seasonInfo.nextLabel} {seasonInfo.nextSeasonYear} season
            </Link>
          </p>
        </div>
      </section>

      <AiringRail entries={airingRail} initialNowSec={Math.floor(Date.now()/1000)} />

      {newsItems.length > 0 && (
        <section aria-label="Latest anime news" className="w-full border-t border-[#E4DCCB]">
          <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2 className="font-headline text-3xl font-bold">Latest headlines</h2>
              <Link href="/news" className="inline-flex min-h-[44px] items-center font-semibold text-[#2456C8] underline decoration-[#D92B1F] decoration-[3px] underline-offset-4">All news</Link>
            </div>
            <ol className="mt-5 divide-y divide-[#E4DCCB] border-y-2 border-[#1A1714]">
              {newsItems.map((item) => (
                <li key={item.id} className="py-4">
                  <p className="text-xs font-bold uppercase tracking-wide text-[#5c554b]">{CATEGORY_LABELS[item.category] ?? "News"} · {relativeTime(item.publishedAt)} · via {item.source}</p>
                  <a href={item.url} target="_blank" rel="noopener noreferrer" className="mt-1 block text-lg font-bold leading-snug hover:text-[#D92B1F]">{item.title}</a>
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}
    </main>
  );
}
