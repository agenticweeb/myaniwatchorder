import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { SEO_FRANCHISES } from "@/lib/seo/franchises";
import { FILLER_LISTS } from "@/lib/seo/filler-lists";
import { Clock } from "lucide-react";
import { InteractiveSearch } from "@/components/InteractiveSearch";
import { fetchCurrentlyAiring } from "@/app/actions";
import { TopBanner } from "@/components/TopBanner";
import { ErrorBoundary } from "@/components/ErrorBoundary";

import { getBatchMediaImages } from "@/lib/anilist-client";
import { SEO_TIERS } from "@/lib/seo/tiers";
import { HowItWorks } from "@/components/HowItWorks";
import { HeaderActions } from "@/components/HeaderActions";
import { getCurrentSeasonSlug } from "@/lib/anilist/get-season-anime";
import { getNews, relativeTime, CATEGORY_LABELS, fanTake, pickHomepageNews } from "@/lib/news";
import { currentSeasonInfo, primaryChartYear } from "@/lib/dynamic-date";
import { buildFillerShameTable } from "@/lib/charts/filler-shame";
import { getAiringRail, getYearChart } from "@/lib/charts/year-chart";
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

  return (
    <main className="min-h-dvh relative flex flex-col">
      {/* Dismissible Brand Marquee Banner */}
      <TopBanner guideCount={SEO_FRANCHISES.length} fillerCount={FILLER_LISTS.length} />

      <header className="sticky top-0 z-50 border-b border-chrono-border/20 bg-background/70 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div
              className="w-9 h-9 rounded-xl bg-chrono-primary flex items-center justify-center shadow-lg shadow-chrono-primary/25"
              aria-hidden="true"
            >
              <Clock className="w-4 h-4 text-white" />
            </div>
            <div>
              <span className="font-extrabold text-sm tracking-tight text-white block leading-none">
                MyAniWatchOrder
              </span>
              <span className="text-[10px] text-[#a8a3b8] uppercase tracking-widest font-semibold">
                Watch Orders, No Filler
              </span>
            </div>
          </div>

          {/* Use the HeaderActions client component here */}
          <Suspense fallback={<div className="h-8 w-28 rounded-full skeleton" />}>
            <HeaderActions />
          </Suspense>
        </div>
      </header>

      {/* Primary Experience Container */}
      <section className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10 sm:space-y-12">
        {/*
          Server-rendered front door (Batch 1): H1, clarity line, verifiable
          counts, and real guide links in the initial HTML, outside the
          Suspense boundary. The interactive builder below is unchanged and
          independently revertible — this block is purely additive.
          Kept compact so search stays in the first 360x640 viewport.
        */}
        <div className="mx-auto w-full max-w-3xl">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Zero first or UBW first? We settle it.
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-chrono-text-muted">
            Every tangled franchise, untangled: what to watch, in what order,
            what to skip. {SEO_FRANCHISES.length} guides · {FILLER_LISTS.length} filler lists.
            Watch-order guides &amp; filler lists only — no video streams.
          </p>
          <nav aria-label="Popular watch order guides" className="mt-4 flex flex-wrap gap-2.5">
            {[
              { label: "Fate watch order", href: "/watch-order/fate-series" },
              { label: "Monogatari watch order", href: "/watch-order/monogatari-series" },
              { label: "Naruto filler list", href: "/filler-list/naruto" },
              { label: "One Piece filler list", href: "/filler-list/one-piece" },
              { label: "Bleach filler list", href: "/filler-list/bleach" },
              { label: "All guides", href: "/watch-order" },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="inline-flex min-h-[44px] shrink-0 items-center rounded-full border border-chrono-border/60 bg-white/5 px-4 text-sm font-semibold text-white hover:border-chrono-primary/50 transition-colors"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
        <ErrorBoundary>
          <Suspense fallback={<div className="h-48 w-full rounded-2xl skeleton" />}>
            <InteractiveSearch initialSuggestions={suggestionsWithImages} airingAnime={airingAnime} guideCount={SEO_FRANCHISES.length} fillerCount={FILLER_LISTS.length} />
          </Suspense>
        </ErrorBoundary>
      </section>

      {seasonPicks.length > 0 && (
        <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 pb-12">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.25em] text-amber-400">
                {seasonInfo.label} {seasonInfo.seasonYear} is live · {seasonInfo.nextLabel} {seasonInfo.nextSeasonYear} starts in {seasonInfo.daysToNext} day{seasonInfo.daysToNext === 1 ? "" : "s"}
              </p>
              <h2 className="mt-1 text-2xl font-black text-white">{seasonInfo.label} {seasonInfo.seasonYear}: the season everyone will argue about</h2>
              <p className="mt-1 text-sm text-zinc-400">Most-wanted premieres, ranked by AniList list adds. Queue your catch-ups before episode 1 drops.</p>
            </div>
            <Link href={`/season/${seasonInfo.slug}`} className="inline-flex min-h-[48px] shrink-0 items-center justify-center rounded-xl bg-amber-400 px-5 py-3 text-sm font-black text-black transition hover:bg-amber-300">Full season →</Link>
          </div>
          <ol className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {seasonPicks.map((entry) => (
              <li key={entry.anilistId} className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">
                <Link href={`/season/${seasonInfo.slug}`} className="block">
                  {entry.coverImage ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={entry.coverImage} alt={`${entry.title} cover`} loading="lazy" className="aspect-[3/4] w-full object-cover" />
                  ) : (
                    <div aria-hidden className="flex aspect-[3/4] w-full items-center justify-center bg-[#141318] text-3xl font-black text-amber-400/70">{entry.rank}</div>
                  )}
                </Link>
                <div className="p-3">
                  <p className="text-xs font-black text-amber-400">#{entry.rank} most wanted</p>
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
                <Link href="/start-cold" className="inline-flex min-h-[48px] shrink-0 items-center justify-center rounded-xl bg-amber-400 px-5 py-3 text-sm font-black text-black transition hover:bg-amber-300">See all start-cold picks →</Link>
              </div>
              <ol className="mt-4 grid grid-cols-3 gap-4 sm:grid-cols-6">
                {startCold.map((entry) => (
                  <li key={entry.anilistId} className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">
                    <Link href="/start-cold" className="block">
                      {entry.coverImage ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={entry.coverImage} alt={`${entry.title} cover`} loading="lazy" className="aspect-[3/4] w-full object-cover" />
                      ) : (
                        <div aria-hidden className="flex aspect-[3/4] w-full items-center justify-center bg-[#141318] text-2xl font-black text-amber-400/70">{entry.rank}</div>
                      )}
                    </Link>
                    <div className="p-2.5">
                      <p className="text-[11px] font-black text-amber-400">{entry.score ?? "—"}%</p>
                      <p className="line-clamp-2 text-xs font-bold leading-snug text-white">{entry.title}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          )}
          <div className="mt-10 grid gap-5 md:grid-cols-2">
            <PollOfWeek />
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
              <p className="text-xs font-black uppercase tracking-[0.25em] text-amber-400">Fight us in public</p>
              <p className="mt-2 text-xl font-black text-white">Charts, news and filler roasts, daily.</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {[
                  { label: "Discord", href: "https://discord.gg/xXQYPUNum" },
                  { label: "Bluesky", href: "https://bsky.app/profile/watchorderhq.bsky.social" },
                  { label: "Telegram", href: "https://t.me/WatchOrderHQ" },
                  { label: "X @WatchOrderHQ", href: "https://x.com/WatchOrderHQ" },
                ].map((c) => (
                  <a key={c.label} href={c.href} target="_blank" rel="noopener noreferrer"
                     className="inline-flex min-h-[44px] items-center rounded-full border border-white/15 px-4 text-sm font-bold text-zinc-200 hover:border-amber-400/60 hover:text-amber-300">
                    {c.label}
                  </a>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}


      {(newsItems.length > 0 || chartTop5.length > 0) && (
        <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 pb-12 space-y-10">
          {newsItems.length > 0 && (
            <div>
              <div className="flex items-end justify-between gap-4">
                <h2 className="text-2xl font-black text-white">🔥 Anime news, fresh off the wire</h2>
                <Link href="/news" className="inline-flex min-h-[48px] shrink-0 items-center justify-center rounded-xl bg-amber-400 px-5 py-3 text-sm font-black text-black transition hover:bg-amber-300">All news →</Link>
              </div>
              <div className="mt-5 grid gap-5 sm:grid-cols-3">
                {newsItems.map((item) => (
                  <article key={item.id} className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] hover:border-amber-400/40 transition-colors">
                    <Link href="/news" className="block">
                      {item.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={item.image} alt="" loading="lazy" className="aspect-[16/9] w-full object-cover" />
                      ) : (
                        <div aria-hidden className="flex aspect-[16/9] w-full items-center justify-center bg-[#141318] text-sm font-black uppercase tracking-widest text-amber-400/80">
                          {CATEGORY_LABELS[item.category] ?? "Anime News"}
                        </div>
                      )}
                    </Link>
                    <div className="p-4">
                      <p className="text-[11px] font-black uppercase tracking-wide text-amber-400">
                        {CATEGORY_LABELS[item.category] ?? "News"} · {relativeTime(item.publishedAt)}
                      </p>
                      <a href={item.url} target="_blank" rel="noopener noreferrer"
                         className="mt-1 block font-bold leading-snug text-white hover:text-amber-300">{item.title}</a>
                      <p className="mt-2 text-sm font-bold text-amber-300">{fanTake(item)}</p>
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
                <h2 className="text-2xl font-black text-white">📊 Best Anime of {chartYear} — Top 5</h2>
                <Link href={`/charts/${chartYear}`} className="inline-flex min-h-[48px] shrink-0 items-center justify-center rounded-xl bg-amber-400 px-5 py-3 text-sm font-black text-black transition hover:bg-amber-300">Full chart →</Link>
              </div>
              <ol className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-5">
                {chartTop5.map((entry) => (
                  <li key={entry.anilistId} className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">
                    <Link href={`/charts/${chartYear}`} className="block">
                      {entry.coverImage ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={entry.coverImage} alt={`${entry.title} cover`} loading="lazy" className="aspect-[3/4] w-full object-cover" />
                      ) : (
                        <div aria-hidden className="flex aspect-[3/4] w-full items-center justify-center bg-[#141318] text-3xl font-black text-amber-400/70">{entry.rank}</div>
                      )}
                    </Link>
                    <div className="p-3">
                      <p className="text-xs font-black text-amber-400">#{entry.rank} · {entry.score ?? "—"}%</p>
                      <p className="mt-0.5 line-clamp-2 text-sm font-bold leading-snug text-white">{entry.title}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </section>
      )}


      <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 pb-12" aria-label="Airing soon">
        <h2 className="text-2xl font-black text-white">📺 Dropping next</h2>
        <p className="mt-1 text-sm text-zinc-400">Next episodes on the clock, from our daily AniList snapshot. Miss one and the group chat spoils it.</p>
        {airingRail.length > 0 ? (
          <ol className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {airingRail.map((entry) => {
              return (
                <li key={entry.anilistId} className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">
                  {entry.coverImage ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={entry.coverImage} alt={`${entry.title} cover`} loading="lazy" className="aspect-[16/10] w-full object-cover" />
                  ) : (
                    <div aria-hidden className="flex aspect-[16/10] w-full items-center justify-center bg-[#141318] text-3xl font-black text-amber-400/70">{entry.title.slice(0, 1)}</div>
                  )}
                  <div className="p-3">
                    <p className="text-xs font-black text-amber-400">Ep {entry.episode} · in {entry.countdown}</p>
                    <p className="mt-0.5 line-clamp-2 text-sm font-bold leading-snug text-white">{entry.title}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="mt-5 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-200">
            Collecting airing times — the next daily snapshot carries episode
            countdowns, and this rail fills itself. No fake timers meanwhile.
          </p>
        )}
      </section>

      <section className="mx-auto w-full max-w-5xl px-4 sm:px-6 pb-4">
        <Link href="/charts/filler-hall-of-shame" className="block rounded-2xl border border-red-400/40 bg-red-400/10 px-5 py-4 hover:border-red-400/70 transition-colors">
          <span className="text-lg font-black text-white">🏆 Filler Hall of Shame</span>
          <span className="mt-1 block text-sm text-zinc-300">{(() => { const top = buildFillerShameTable().ranked[0]; return top ? `${top.franchiseName} is ${top.fillerPct}% filler.` : "Filler, ranked."; })()} Which anime wastes the most of your life? Ranked, with hours saved.</span>
        </Link>
      </section>

      <section className="mx-auto w-full max-w-5xl px-4 sm:px-6 pb-4" aria-label="Daily filler games">
        <FillerRoulette pool={roulettePool()} daily={dailyCursedArc()} />
        <Link href="/play" className="mt-4 block rounded-2xl border border-amber-400/40 bg-amber-400/10 px-5 py-4 hover:border-amber-400/70 transition-colors">
          <span className="text-lg font-black text-white">🗑️ Guess the Filler % — today&apos;s game</span>
          <span className="mt-1 block text-sm text-zinc-300">Five guesses, higher/lower, real arc-map numbers. Conan is 47.7% — can you call today&apos;s board? Streak stays on your device.</span>
        </Link>
      </section>

      <section className="mx-auto w-full max-w-5xl px-4 sm:px-6 pb-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Link href="/start-cold" className="block rounded-2xl border border-amber-400/40 bg-amber-400/10 px-5 py-4 hover:border-amber-400/70 transition-colors">
            <span className="text-lg font-black text-white">🧊 Start cold tonight</span>
            <span className="mt-1 block text-sm text-zinc-300">Zero homework picks by genre. Episode 1 is the beginning.</span>
          </Link>
          <Link href="/charts/time-cost" className="block rounded-2xl border border-white/15 bg-white/[0.03] px-5 py-4 hover:border-amber-400/60 transition-colors">
            <span className="text-lg font-black text-white">⏱️ What will it cost your life?</span>
            <span className="mt-1 block text-sm text-zinc-300">Catch-up hours per franchise, filler already cut.</span>
          </Link>
        </div>
        {seasonPicks.length === 0 && (<div className="mt-4"><PollOfWeek /></div>)}
      </section>

      {/* How It Works — onboarding for new users (Runway #2) */}
      <HowItWorks />

      {/* Fully Informative Footer System */}
      <footer className="border-t border-chrono-border/20 bg-chrono-surface/20 py-10 backdrop-blur-md mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="space-y-3">
            <span className="font-extrabold text-sm tracking-tight text-white block">
              Browse Guides
            </span>
            <p className="text-xs text-[#a8a3b8] leading-relaxed max-w-xs">
              Fate routes, Monogatari orders, One Piece filler — settled with numbers, not vibes. No account needed to track progress.
            </p>
          </div>
          <div>
            <h2 className="text-xs font-bold text-[#a8a3b8] uppercase tracking-wider mb-3">
              Guides &amp; Tools
            </h2>
            <ul className="space-y-2 text-xs text-[#a8a3b8]">
              <li>
                <Link
                  href={`/season/${getCurrentSeasonSlug()}`}
                  className="hover:text-chrono-primary transition-colors font-semibold text-white"
                >
                  This Season&apos;s Anime — Watch Orders
                </Link>
              </li>
              <li>
                <Link href="/watch-order" className="hover:text-chrono-primary transition-colors">
                  All {SEO_FRANCHISES.length} Anime Watch Orders
                </Link>
              </li>
              <li>
                <Link href="/filler-list" className="hover:text-chrono-primary transition-colors">
                  {FILLER_LISTS.length} Anime Filler Lists
                </Link>
              </li>
              <li>
                <Link href="/methodology" className="hover:text-chrono-primary transition-colors">
                  How our watch orders are built
                </Link>
              </li>
              <li>
                <a
                  href="https://github.com/agenticweeb/myaniwatchorder"
                  className="hover:text-chrono-primary transition-colors"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  GitHub Repository
                </a>
              </li>
            </ul>
          </div>
          <div>
            <h2 className="text-xs font-bold text-[#a8a3b8] uppercase tracking-wider mb-3">
              Popular Franchises
            </h2>
            <div className="flex flex-wrap gap-2">
              {[
                { label: "Fate Series", href: "/watch-order/fate-series" },
                { label: "Monogatari", href: "/watch-order/monogatari-series" },
                { label: "Naruto Filler", href: "/filler-list/naruto" },
                { label: "One Piece Filler", href: "/filler-list/one-piece" },
                { label: "Bleach Filler", href: "/filler-list/bleach" },
                { label: "Gundam UC", href: "/watch-order/gundam-uc" },
              ].map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="inline-flex min-h-[44px] items-center text-xs bg-white/5 px-3.5 rounded-full border border-chrono-border/60 text-[#a8a3b8] hover:text-white hover:border-chrono-primary/40 transition-colors"
                >
                  {item.label}
                </Link>
              ))}
            </div>
          </div>
        </div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 mt-8 pt-6 border-t border-chrono-border/10 text-center space-y-2 select-none">
          <div className="flex items-center justify-center gap-4 text-[11px] font-semibold">
            <Link href="/privacy" className="text-[#a8a3b8] hover:text-white transition-colors">
              Privacy Policy
            </Link>
            <span className="text-chrono-border" aria-hidden="true">·</span>
            <Link href="/terms" className="text-[#a8a3b8] hover:text-white transition-colors">
              Terms of Service
            </Link>
          </div>
          <p className="text-[10px] text-chrono-text-dim">
            © {new Date().getFullYear()} MyAniWatchOrder • Watch-order guides &amp; filler lists only — no video streams.
          </p>
        </div>
      </footer>
    </main>
  );
}
