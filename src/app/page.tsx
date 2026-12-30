import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { SEO_FRANCHISES } from "@/lib/seo/franchises";
import { FILLER_LISTS } from "@/lib/seo/filler-lists";
import { InteractiveSearch } from "@/components/InteractiveSearch";
import { fetchCurrentlyAiring } from "@/app/actions";
import { ErrorBoundary } from "@/components/ErrorBoundary";

import { getBatchMediaImages } from "@/lib/anilist-client";
import { SEO_TIERS } from "@/lib/seo/tiers";
import { HowItWorks } from "@/components/HowItWorks";
import { getCurrentSeasonSlug } from "@/lib/anilist/get-season-anime";
import { getNews, relativeTime, CATEGORY_LABELS, fanTake, pickHomepageNews } from "@/lib/news";
import { currentSeasonInfo, issueNumber, primaryChartYear } from "@/lib/dynamic-date";
import { buildFillerShameTable } from "@/lib/charts/filler-shame";
import { getAiringRail, getYearChart } from "@/lib/charts/year-chart";
import { FeatureRail } from "@/components/FeatureRail";
import { PollOfWeek } from "@/components/PollOfWeek";
import { FillerRoulette } from "@/components/FillerRoulette";
import { dailyCursedArc, roulettePool } from "@/lib/roulette";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://aniwatchorder.cc";

export const metadata: Metadata = {
  alternates: { canonical: siteUrl },
};

export const revalidate = 1800;

// 1. Define the base suggestions on the server
const BASE_SUGGESTIONS = [
  { title: "Fate Series", malId: 10087, anilistId: 10087, imageUrl: "/suggestions/fate.jpg", score: 8.3, tag: "Multiverse", desc: "Routes are parallel realities, not sequels.", slug: "fate-series" },
  { title: "Monogatari Series", malId: 5081, anilistId: 5081, imageUrl: "/suggestions/monogatari.jpeg", score: 8.4, tag: "Non-Linear", desc: "Release vs chronological is a real debate.", slug: "monogatari-series" },
  { title: "Steins;Gate", malId: 9253, anilistId: 9253, imageUrl: "/suggestions/Steins;Gate.jpeg", score: 9.1, tag: "Time Travel", desc: "Routes are not linear sequels.", slug: "steins-gate" },
  { title: "JoJo's Bizarre Adventure", malId: 14719, anilistId: 14719, imageUrl: "/suggestions/JoJo's Bizarre Adventure.jpeg", score: 8.2, tag: "Generational", desc: "Each Part shifts art, genre, and protagonist.", slug: "jojo-bizarre-adventure" },
  { title: "Neon Genesis Evangelion", malId: 30, anilistId: 30, imageUrl: "/suggestions/Neon Genesis Evangelion.jpeg", score: 8.3, tag: "Alt Reality", desc: "TV, End of Eva, and Rebuilds — three endings.", slug: "neon-genesis-evangelion" },
  { title: "Gundam (Universal Century)", malId: 80, anilistId: 80, imageUrl: "/suggestions/Gundam (Universal Century).jpeg", score: 7.8, tag: "Decades", desc: "40+ years of UC media. Jump carefully.", slug: "gundam-uc" },
  { title: "One Piece", malId: 21, anilistId: 21, imageUrl: "", score: 9.0, tag: "Long Runner", desc: "1100+ episodes. Skip filler, keep G-8.", slug: "one-piece" },
  { title: "Naruto", malId: 20, anilistId: 20, imageUrl: "", score: 8.5, tag: "Filler Heavy", desc: "Skip massive multi-season blocks of filler.", slug: "naruto" },
  { title: "Bleach", malId: 269, anilistId: 269, imageUrl: "", score: 8.2, tag: "Filler Heavy", desc: "Cut away from canonical battles to skip filler.", slug: "bleach" },
  { title: "Dragon Ball", malId: 223, anilistId: 223, imageUrl: "", score: 8.0, tag: "Decades", desc: "Mix of main stories, non-canon films, and Kai.", slug: "dragon-ball" },
  { title: "Code Geass", malId: 1575, anilistId: 1575, imageUrl: "", score: 8.7, tag: "Split Timeline", desc: "Film trilogy rewrites key deaths for modern sequels.", slug: "code-geass" },
  { title: "Haruhi Suzumiya", malId: 849, anilistId: 849, imageUrl: "", score: 8.0, tag: "Non-Linear", desc: "Broadcast order intentionally jumps through time.", slug: "haruhi-suzumiya" },
  { title: "Durarara!!", malId: 6746, anilistId: 6746, imageUrl: "", score: 8.0, tag: "Multi-POV", desc: "Non-linear narrative chunks with confusing suffixes.", slug: "durarara" },
  { title: "Toaru (Index & Railgun)", malId: 4654, anilistId: 4654, imageUrl: "", score: 7.5, tag: "Overlap", desc: "Spin-offs take place simultaneously from different POVs.", slug: "toaru-series" },
  { title: "Horimiya", malId: 42897, anilistId: 124080, imageUrl: "", score: 8.1, tag: "Intercut", desc: "Second season adapts chapters skipped in the first.", slug: "horimiya" },
  { title: "My Hero Academia", malId: 31964, anilistId: 21459, imageUrl: "", score: 8.0, tag: "Canon Movies", desc: "Know exactly which episode to pause to watch movies.", slug: "my-hero-academia" },
  { title: "Baccano!", malId: 2251, anilistId: 2251, imageUrl: "", score: 8.5, tag: "Anachronistic", desc: "Skips across multiple different decades simultaneously.", slug: "baccano" },
  { title: "Danganronpa", malId: 16592, anilistId: 16592, imageUrl: "", score: 7.5, tag: "Swap Order", desc: "Swap back and forth between two airing seasons.", slug: "danganronpa" },
  { title: "Clannad", malId: 2167, anilistId: 2167, imageUrl: "", score: 8.5, tag: "Alt Routes", desc: "OVA episodes completely change the final outcome.", slug: "clannad" },
  { title: "Haikyu!!", malId: 20583, anilistId: 20464, imageUrl: "", score: 8.7, tag: "Canon Movies", desc: "Critical story progression hidden between seasons.", slug: "haikyu" },
];

// 2. Make the page an async Server Component
function shortCoverTitle(title: string): string {
  const lower = title.toLowerCase();
  if (lower.includes("steel ball run")) return "Steel Ball Run";
  if (lower.includes("thousand-year blood war")) return "BLEACH TYBW";
  if (lower.startsWith("re:zero")) return "Re:ZERO S4";
  if (lower.startsWith("black clover")) return "Black Clover S2";
  if (lower.startsWith("mashle")) return "MASHLE";
  const season = title.match(/ Season (\d+)/)?.[1];
  const base = title.replace(/ - .*$/, "").replace(/: .*$/, "");
  return (season ? `${base} S${season}` : base).slice(0, 34);
}
export default async function Page() {
  // Combine BASE_SUGGESTIONS with all anime from SEO_TIERS to ensure we fetch images for all of them
  const tierAnime = SEO_TIERS.flatMap(t => t.anime).map(a => {
    const seoFranchise = SEO_FRANCHISES.find(f => f.slug === a.slug);
    return {
      title: a.title,
      malId: seoFranchise?.anilistId || 0,
      anilistId: seoFranchise?.anilistId || 0,
      imageUrl: "",
      score: 0,
      tag: a.tag,
      desc: "",
      slug: a.slug || ""
    };
  });

  const uniqueTitles = new Set();
  const allSuggestions = [...BASE_SUGGESTIONS, ...tierAnime].filter(s => {
    if (uniqueTitles.has(s.title)) return false;
    uniqueTitles.add(s.title);
    return true;
  });

  // 1. Collect all AniList IDs that need images
  const idsToFetch = allSuggestions
    .filter(s => !s.imageUrl && s.anilistId)
    .map(s => s.anilistId as number);

  // 2. Fetch currently airing + batch images in parallel so cold/ISR renders never stall sequentially
  const newsFeed = getNews();
  const newsItems = pickHomepageNews(newsFeed.items, 3);
  const chartYear = primaryChartYear();
  const seasonInfo = currentSeasonInfo();
  const chartPrimary = await getYearChart(chartYear).catch(() => null);
  const chartTop5 = chartPrimary?.views.topRated.slice(0, 5) ?? [];
  const startCold = chartPrimary?.views.nonSequel.slice(0, 6) ?? [];
  const seasonChart = await getYearChart(seasonInfo.seasonYear).catch(() => null);
  const seasonPicks = (seasonChart?.entries ?? [])
    .filter((e) => e.season === seasonInfo.season && e.seasonYear === seasonInfo.seasonYear)
    .slice(0, 8);
  const airingRail = await getAiringRail(8).catch(() => []);
  const [airingRes, imagesRes] = await Promise.allSettled([
    fetchCurrentlyAiring(),
    getBatchMediaImages(idsToFetch),
  ]);
  const airingAnime = airingRes.status === "fulfilled" ? airingRes.value : [];
  const imageMap = imagesRes.status === "fulfilled" ? imagesRes.value : {};

  // 3. Merge the fetched images into our suggestions array
  const suggestionsWithImages = allSuggestions.map(suggestion => {
    if (suggestion.imageUrl) return suggestion;
    if (suggestion.anilistId && imageMap[suggestion.anilistId]) {
      return { ...suggestion, imageUrl: imageMap[suggestion.anilistId] };
    }
    return suggestion; // Fallback to monogram if still missing
  });

  const heroCovers = [...chartTop5, ...seasonPicks, ...startCold, ...airingRail]
    .filter((e, i, arr) => e.coverImage && arr.findIndex((x) => x.anilistId === e.anilistId) === i)
    .slice(0, 6);

  return (
    <main className="min-h-dvh relative flex flex-col">
      {/* Dismissible Brand Marquee Banner */}


      {/* Primary Experience Container */}
      <section className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-10 space-y-8 sm:space-y-10">
        {/*
          Server-rendered front door (Batch 1): H1, clarity line, verifiable
          counts, and real guide links in the initial HTML, outside the
          Suspense boundary. The interactive builder below is unchanged and
          independently revertible — this block is purely additive.
          Kept compact so search stays in the first 360x640 viewport.
        */}
        <div className="halftone grid min-w-0 items-center gap-5 py-2 sm:gap-8 lg:grid-cols-[1.08fr_0.92fr]">
          <div className="min-w-0">
            <p className="issue-header text-[#e63b2e]">Issue #{issueNumber()} — watch orders · filler lists · zero streams</p><span className="stamp mt-3">Settled with numbers</span>
            <h1 className="page-title mt-3 sm:mt-4 leading-[0.98] tracking-tight text-[#f2ead9] sm:">
              Zero first or UBW first? <span className="text-[#e63b2e]">We settle it.</span>
            </h1>
            <p className="mt-3 max-w-xl text-sm sm:mt-5 sm:text-base leading-relaxed text-chrono-text-muted sm:text-lg">
              Every tangled franchise, untangled: what to watch, in what order,
              what to skip. {SEO_FRANCHISES.length} guides · {FILLER_LISTS.length} filler lists —
              settled with numbers, not vibes.
            </p>
            <div className="mt-4 flex flex-nowrap gap-2 sm:mt-7 sm:flex-wrap sm:gap-3 [&>a]:min-w-0 [&>a]:flex-1 [&>a]:!px-2 [&>a]:text-center [&>a]:whitespace-nowrap [&>a]:overflow-hidden [&>a]:!text-[12px] [&>a]:leading-none [&>a]:min-h-[48px] sm:[&>a]:min-h-[52px] sm:[&>a]:flex-none sm:[sm:[&>a]:px-6>a]:!px-6 sm:[&>a]:!text-base">
              <Link href="/watch-order/fate-series" className="btn-signal">Settle Fate first →</Link>
              <Link href="/discover" className="btn-outline">Find tonight&apos;s show</Link>
            </div>
            <p className="mt-3 hidden text-sm text-chrono-text-dim sm:block">
              Popular: <Link href="/watch-order/monogatari-series" className="font-bold text-white underline underline-offset-4">Monogatari</Link>
              {" · "}<Link href="/filler-list/naruto" className="font-bold text-white underline underline-offset-4">Naruto filler</Link>
              {" · "}<Link href="/filler-list/one-piece" className="font-bold text-white underline underline-offset-4">One Piece filler</Link>
            </p>
            <dl aria-label="Site receipts" className="mt-6 hidden grid-cols-3 divide-x-2 divide-[#f2ead9]/20 border-y-2 border-[#f2ead9]/20 py-3 sm:grid">
              {[[String(SEO_FRANCHISES.length),"guides settled"],[String(FILLER_LISTS.length),"filler lists mapped"],[chartTop5[0]?.score ? `${chartTop5[0].score}%` : "—",`top of ${chartYear}`]].map(([v,l],i)=>(
                <div key={l} className={i===0?"pr-4":"px-4"}><dt className="order-2 font-mono text-xs uppercase tracking-wider text-zinc-400">{l}</dt><dd className="font-mono text-2xl font-black" style={{color:["#38bdf8","#a3e635","#f472b6"][i]}}>{v}</dd></div>
              ))}
            </dl>
            <nav aria-label="Fan extras" className="mt-4 hidden flex-wrap gap-2 sm:flex">
              {[["Order Court","/court","#a78bfa"],["Daily Game","/play","#a3e635"],["Roulette","/discover#roulette","#f472b6"],["Passport","/passport","#22d3ee"]].map(([label,href,color])=>(
                <Link key={href} href={href} style={{borderColor:color,color}} className="inline-flex min-h-[44px] items-center rounded-md border-2 px-3 font-mono text-xs font-bold uppercase tracking-wide shadow-[3px_3px_0_#000] transition hover:-translate-y-0.5">{label} →</Link>
              ))}
            </nav>
          </div>
          {heroCovers.length > 0 ? (
            <div className="relative -mx-4 min-w-0 sm:mx-0">
            <ol aria-label="Trending covers" className="flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-4 pr-14 [mask-image:linear-gradient(to_right,black_82%,transparent_98%)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:grid sm:grid-cols-3 sm:gap-3 sm:overflow-visible sm:px-0 sm:pb-0 sm:pr-0 sm:[mask-image:none]">
              {heroCovers.map((entry, i) => (
                <li key={entry.anilistId} className={`card-surface w-[31%] flex-none basis-[31%] snap-start overflow-hidden sm:w-auto sm:basis-auto ${i % 3 === 1 ? "sm:translate-y-3 sm:rotate-1" : i % 3 === 2 ? "sm:-rotate-1" : ""}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={entry.coverImage ?? ""} alt={`${shortCoverTitle(entry.title)} cover`} loading={i < 3 ? "eager" : "lazy"} className="aspect-[3/4] w-full object-cover sm:aspect-[4/4.4]" />
                  <p className="line-clamp-2 h-[2.5rem] overflow-hidden px-2.5 py-1.5 text-xs font-bold leading-snug text-white">{shortCoverTitle(entry.title)}</p>
                </li>
              ))}
            </ol>
            <span aria-hidden className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded-md border-2 border-[#f2ead9]/70 bg-[#0e0e10]/90 px-2 py-1 font-mono text-xs font-bold uppercase tracking-wide text-[#f2ead9] sm:hidden">More →</span>
            </div>
          ) : null}
        </div>
        <ErrorBoundary>
          <Suspense fallback={<div className="h-48 w-full rounded-lg skeleton" />}>
            <InteractiveSearch initialSuggestions={suggestionsWithImages} airingAnime={airingAnime} guideCount={SEO_FRANCHISES.length} fillerCount={FILLER_LISTS.length} />
          </Suspense>
        </ErrorBoundary>
      </section>

      <FeatureRail />
      {seasonPicks.length > 0 && (
        <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 pb-16 pt-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.25em] text-zinc-400">
                {seasonInfo.label} {seasonInfo.seasonYear} is live · {seasonInfo.nextLabel} {seasonInfo.nextSeasonYear} starts in {seasonInfo.daysToNext} day{seasonInfo.daysToNext === 1 ? "" : "s"}
              </p>
              <h2 className="mt-1 border-l-8 border-[#22d3ee] pl-3 text-2xl text-white">{seasonInfo.label} {seasonInfo.seasonYear}: the season everyone will argue about</h2>
              <p className="mt-1 text-sm text-zinc-400">Most-wanted premieres, ranked by AniList list adds. Queue your catch-ups before episode 1 drops.</p>
            </div>
            <Link href={`/season/${seasonInfo.slug}`} className="inline-flex min-h-[48px] shrink-0 items-center justify-center rounded-md border border-white/25 px-5 py-3 text-sm font-black text-white transition hover:border-[#22d3ee] hover:text-[#22d3ee]">Full season →</Link>
          </div>
          <ol className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {seasonPicks.map((entry) => (
              <li key={entry.anilistId} className="card-surface">
                <Link href={`/season/${seasonInfo.slug}`} className="block">
                  {entry.coverImage ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={entry.coverImage} alt={`${entry.title} cover`} loading="lazy" className="aspect-[3/4] w-full object-cover" />
                  ) : (
                    <div aria-hidden className="flex aspect-[3/4] w-full items-center justify-center bg-[#141318] text-3xl font-black text-zinc-500">{entry.rank}</div>
                  )}
                </Link>
                <div className="p-3">
                  <p className="text-xs font-black text-zinc-300">#{entry.rank} most wanted</p>
                  <p className="mt-0.5 line-clamp-2 text-sm font-bold leading-snug text-white">{entry.title}</p>
                </div>
              </li>
            ))}
          </ol>
          {startCold.length > 0 && (
            <div className="mt-10">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h3 className="text-xl font-black text-white">Start cold tonight — zero homework</h3>
                  <p className="mt-1 text-sm text-zinc-400">No prequel, no 200-episode debt. Episode 1 is the beginning.</p>
                </div>
                <Link href="/start-cold" className="inline-flex min-h-[48px] shrink-0 items-center justify-center rounded-lg border border-white/15 px-5 py-3 text-sm font-black text-zinc-100 transition hover:bg-white/[0.04]">See all start-cold picks →</Link>
              </div>
              <ol className="mt-4 grid grid-cols-3 gap-4 sm:grid-cols-6">
                {startCold.map((entry) => (
                  <li key={entry.anilistId} className="card-surface">
                    <Link href="/start-cold" className="block">
                      {entry.coverImage ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={entry.coverImage} alt={`${entry.title} cover`} loading="lazy" className="aspect-[3/4] w-full object-cover" />
                      ) : (
                        <div aria-hidden className="flex aspect-[3/4] w-full items-center justify-center bg-[#141318] text-2xl font-black text-zinc-500">{entry.rank}</div>
                      )}
                    </Link>
                    <div className="p-2.5">
                      <p className="text-xs font-black text-zinc-300">{entry.score ?? "—"}%</p>
                      <p className="line-clamp-2 text-sm font-bold leading-snug text-white">{entry.title}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          )}
          <div className="mt-10 grid gap-5 md:grid-cols-2">
            <PollOfWeek />
            <div className="rounded-lg border border-white/10 bg-white/[0.03] p-5">
              <p className="text-xs font-black uppercase tracking-[0.25em] text-zinc-400">Fight us in public</p>
              <p className="mt-2 text-xl font-black text-white">Charts, news and filler roasts, daily.</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {[
                  { label: "Discord", href: "https://discord.gg/xXQYPUNum" },
                  { label: "Bluesky", href: "https://bsky.app/profile/watchorderhq.bsky.social" },
                  { label: "Telegram", href: "https://t.me/WatchOrderHQ" },
                  { label: "X @WatchOrderHQ", href: "https://x.com/WatchOrderHQ" },
                ].map((c) => (
                  <a key={c.label} href={c.href} target="_blank" rel="noopener noreferrer"
                     className="inline-flex min-h-[44px] items-center rounded-md border border-white/15 px-4 text-sm font-bold text-zinc-200 hover:border-white/15 hover:text-zinc-100">
                    {c.label}
                  </a>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}


      {(newsItems.length > 0 || chartTop5.length > 0) && (
        <section className="paper-band w-full px-4 sm:px-6 py-14"><div className="mx-auto w-full max-w-7xl space-y-14">
          {newsItems.length > 0 && (
            <div>
              <div className="flex items-end justify-between gap-4">
                <h2 className="border-l-8 border-[#38bdf8] pl-3 text-2xl text-white">Anime news, fresh off the wire</h2>
                <Link href="/news" className="inline-flex min-h-[48px] shrink-0 items-center justify-center rounded-md border border-white/25 px-5 py-3 text-sm font-black text-white transition hover:border-[#38bdf8] hover:text-[#38bdf8]">All news →</Link>
              </div>
              <div className="mt-5 grid gap-5 sm:grid-cols-3">
                {newsItems.map((item) => (
                  <article key={item.id} className="card-surface">
                    <Link href="/news" className="block">
                      {item.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={item.image} alt="" loading="lazy" className="aspect-[16/9] w-full object-cover" />
                      ) : (
                        <div aria-hidden className="flex aspect-[16/9] w-full items-center justify-center bg-[#141318] text-sm font-black uppercase tracking-widest text-zinc-400">
                          {CATEGORY_LABELS[item.category] ?? "Anime News"}
                        </div>
                      )}
                    </Link>
                    <div className="p-4">
                      <p className="text-xs font-black uppercase tracking-wide text-zinc-300">
                        {CATEGORY_LABELS[item.category] ?? "News"} · {relativeTime(item.publishedAt)}
                      </p>
                      <a href={item.url} target="_blank" rel="noopener noreferrer"
                         className="mt-1 block font-bold leading-snug text-white hover:text-zinc-100">{item.title}</a>
                      <p className="mt-2 text-sm font-bold text-zinc-200">{fanTake(item)}</p>
                      <p className="mt-1 text-xs text-zinc-500">via {item.source}</p>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}
          {chartTop5.length > 0 && (
            <div>
              <div className="flex items-end justify-between gap-4">
                <h2 className="border-l-8 border-[#a3e635] pl-3 text-2xl text-white">Best Anime of {chartYear} — Top 5</h2>
                <Link href={`/charts/${chartYear}`} className="inline-flex min-h-[48px] shrink-0 items-center justify-center rounded-md border border-white/25 px-5 py-3 text-sm font-black text-white transition hover:border-[#a3e635] hover:text-[#a3e635]">Full chart →</Link>
              </div>
              <ol className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-5">
                {chartTop5.map((entry) => (
                  <li key={entry.anilistId} className="card-surface">
                    <Link href={`/charts/${chartYear}`} className="block">
                      {entry.coverImage ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={entry.coverImage} alt={`${entry.title} cover`} loading="lazy" className="aspect-[3/4] w-full object-cover" />
                      ) : (
                        <div aria-hidden className="flex aspect-[3/4] w-full items-center justify-center bg-[#141318] text-3xl font-black text-zinc-500">{entry.rank}</div>
                      )}
                    </Link>
                    <div className="p-3">
                      <p className="text-xs font-black text-zinc-300">#{entry.rank} · {entry.score ?? "—"}%</p>
                      <p className="mt-0.5 line-clamp-2 text-sm font-bold leading-snug text-white">{entry.title}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div></section>
      )}


      <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-14 border-t border-white/10" aria-label="Airing soon">
        <h2 className="border-l-8 border-[#f472b6] pl-3 text-2xl text-white">Dropping next</h2>
        <p className="mt-1 text-sm text-zinc-400">Next episodes on the clock, from our daily AniList snapshot. Miss one and the group chat spoils it.</p>
        {airingRail.length > 0 ? (
          <ol className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {airingRail.map((entry) => {
              return (
                <li key={entry.anilistId} className="card-surface">
                  {entry.coverImage ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={entry.coverImage} alt={`${entry.title} cover`} loading="lazy" className="aspect-[16/10] w-full object-cover" />
                  ) : (
                    <div aria-hidden className="flex aspect-[16/10] w-full items-center justify-center bg-[#141318] text-3xl font-black text-zinc-500">{entry.title.slice(0, 1)}</div>
                  )}
                  <div className="p-3">
                    <p className="text-xs font-black text-zinc-300">Ep {entry.episode} · in {entry.countdown}</p>
                    <p className="mt-0.5 line-clamp-2 text-sm font-bold leading-snug text-white">{entry.title}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="mt-5 rounded-lg border border-white/15 bg-white/[0.03] px-4 py-3 text-sm text-zinc-200">
            Collecting airing times — the next daily snapshot carries episode
            countdowns, and this rail fills itself. No fake timers meanwhile.
          </p>
        )}
      </section>

      <section className="mx-auto w-full max-w-7xl px-4 sm:px-6 pb-4">
        <Link href="/charts/filler-hall-of-shame" className="block rounded-lg border border-red-400/40 bg-red-400/10 px-5 py-4 hover:border-red-400/70 transition-colors">
          <span className="text-lg font-black text-white">🏆 Filler Hall of Shame</span>
          <span className="mt-1 block text-sm text-zinc-300">{(() => { const top = buildFillerShameTable().ranked[0]; return top ? `${top.franchiseName} is ${top.fillerPct}% filler.` : "Filler, ranked."; })()} Which anime wastes the most of your life? Ranked, with hours saved.</span>
        </Link>
      </section>

      <section className="mx-auto w-full max-w-7xl px-4 sm:px-6 pb-4" aria-label="Daily filler games">
        <FillerRoulette pool={roulettePool()} daily={dailyCursedArc()} />
        <Link href="/play" className="mt-4 block rounded-lg border border-white/15 bg-white/[0.03] px-5 py-4 hover:border-white/15 transition-colors">
          <span className="text-lg font-black text-white">🗑️ Guess the Filler % — today&apos;s game</span>
          <span className="mt-1 block text-sm text-zinc-300">Five guesses, higher/lower, real arc-map numbers. Conan is 47.7% — can you call today&apos;s board? Streak stays on your device.</span>
        </Link>
      </section>

      <section className="mx-auto w-full max-w-7xl px-4 sm:px-6 pb-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Link href="/charts/time-cost" className="block rounded-lg border border-white/15 bg-white/[0.03] px-5 py-4 hover:border-white/15 transition-colors">
            <span className="text-lg font-black text-white">⏱️ What will it cost your life?</span>
            <span className="mt-1 block text-sm text-zinc-300">Catch-up hours per franchise, filler already cut.</span>
          </Link>
        </div>
        {seasonPicks.length === 0 && (<div className="mt-4"><PollOfWeek /></div>)}
      </section>

      {/* How It Works — onboarding for new users (Runway #2) */}
      <HowItWorks />

      {/* Fully Informative Footer System */}
    </main>
  );
}
