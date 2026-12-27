import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { SEO_FRANCHISES, getFranchiseBySlug } from "@/lib/seo/franchises";
import { findCuratedFranchise, curatedToV2Result } from "@/lib/knowledge/curated-franchises";
import { generateWatchOrderAction } from "@/app/actions";
import FlowchartV2 from "@/components/FlowchartV2";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { getEditorialGuide } from "@/lib/seo/editorial-guides";
import { EditorialGuideSection } from "@/components/EditorialGuideSection";
import { FILLER_LISTS } from "@/lib/seo/filler-lists";
import { CompactOrderTable } from "@/components/CompactOrderTable";
import { CatchUpBridge } from "@/components/CatchUpBridge";
import { CatchUpCalculator } from "@/components/CatchUpCalculator";
import { WatchlistButton } from "@/components/WatchlistButton";
import { ShareBar } from "@/components/ShareBar";
import { getPremiereDateForAnilistId } from "@/lib/charts/year-chart";
import { getNews, premiereDateFromNews } from "@/lib/news";
import { getBatchMediaImages } from "@/lib/anilist-client";
import { OrderDebateDiff } from "@/components/OrderDebateDiff";
import { debateForSlug } from "@/lib/seo/order-debates";
import { GuideEnrichmentSection } from "@/components/GuideEnrichmentSection";
import { decideColdFailure } from "@/lib/cold-failure";
import {
  isBuildPhase,
  withDeadline,
  BUILD_PAGE_DEADLINE_MS,
  DeadlineExceededError,
  buildFailureCircuit,
} from "@/lib/build-phase";
import { debateLineFor } from "@/lib/share/reddit-markdown";
import { isDegradedResult } from "@/lib/cache-gate";
import {
  fillerLinksForFranchise,
  relatedFranchiseLinks,
  seasonLinks,
} from "@/lib/seo/internal-links";
import {
  getCurrentSeasonSlug,
  getPreviousSeasonSlug,
} from "@/lib/anilist/get-season-anime";

// Caching (Batch 2 diagnosis): this route previously built as ƒ Dynamic
// despite `revalidate` because (1) there was no generateStaticParams, so
// Next had no param set to prerender, and (2) generation performs uncached
// POST fetches (AniList GraphQL, AI providers) plus Redis reads, which opt
// a route out of static rendering. `revalidate` alone never engaged ISR.
//
// Intentional behavior now: every known SEO slug is prerendered at build
// (generateStaticParams + dynamicParams=false; unknown slugs 404) and
// revalidated at most hourly. 1h matches the degraded-result Redis TTL, so
// a degraded page cannot outlive its data cache by much. If generation
// fails during build (AniList unreachable), the build still succeeds: the
// page renders curated ground truth where available, otherwise a real
// direct-answer shell (never the old thin "calculating" page) that ISR
// replaces on the next revalidation. At runtime, cold failure with no
// curated fallback still throws (Batch 1: HTTP 500, no-store, non-indexable).
export const revalidate = 3600;
export const dynamicParams = false;
// Bounded upstream budget: graph BFS (5-way, 8s/fetch) + AI providers must
// fail fast to curated/snapshot fallbacks instead of hanging the request.
export const maxDuration = 60;

export function generateStaticParams() {
  return SEO_FRANCHISES.map((franchise) => ({ slug: franchise.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const franchise = getFranchiseBySlug(slug);
  if (!franchise) return {};

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://aniwatchorder.cc";
  const canonicalUrl = `${siteUrl}/watch-order/${franchise.slug}`;

  const curated = findCuratedFranchise(franchise.name);
  const firstPathEntries = curated?.paths[0]?.groups.flatMap((g) => g.entries) ?? [];
  const entriesCount = firstPathEntries.length;
  const hoursCount = Math.round(
    firstPathEntries.reduce((sum, e) => sum + (e.episodes || 1) * (e.durationMinutes || 24), 0) / 60
  );
  const statsParams = entriesCount > 0 ? `&entries=${entriesCount}&hours=${hoursCount}` : "";

  const ogImageUrl = `${siteUrl}/api/chart-card?view=guide&slug=${franchise.slug}${statsParams}`;

  return {
    title: franchise.h1,
    description: franchise.description,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title: franchise.h1,
      description: franchise.description,
      url: canonicalUrl,
      type: "article",
      images: [{ url: ogImageUrl, width: 1600, height: 900, alt: `${franchise.name} watch order card` }],
    },
    twitter: {
      card: "summary_large_image",
      title: franchise.h1,
      description: franchise.description,
      images: [{ url: ogImageUrl, width: 1600, height: 900, alt: `${franchise.name} watch order card` }],
    },
  };
}

export default async function WatchOrderPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const franchise = getFranchiseBySlug(slug);
  if (!franchise) notFound();
  const editorialGuide = getEditorialGuide(slug);

  const defaultPrefs = {
    timeBudget: "regular",
    mood: ["all"],
    skipPreference: "smart-skip" as const,
    includeMovies: true,
    includeOVAs: true,
    includeSpecials: true,
    includeRecaps: false,
    preferredPath: "optimal" as const,
    language: "english" as const,
  };

  let result;
  try {
    if (isBuildPhase() && buildFailureCircuit.exhausted) {
      // AniList storm at build: stop paying the deadline per page.
      throw new Error("Build generation circuit open — prerendering fallback for ISR replacement.");
    }
    const generation = generateWatchOrderAction({
      animeName: franchise.name,
      anilistId: franchise.anilistId,
      scope: "franchise",
      preferences: defaultPrefs,
    });
    // Build prerender races a hard deadline (PR #16 preview: AniList 429
    // storm + dead AI providers pushed pages past Next's 60s budget and
    // failed the build). On timeout the catch below renders curated
    // ground truth or the direct-answer shell; ISR replaces it within 1h.
    // Runtime is unchanged: cold failure still throws (Batch 1).
    const actionResult = isBuildPhase()
      ? await withDeadline(generation, BUILD_PAGE_DEADLINE_MS)
      : await generation;
    
    if (!actionResult.success) {
      throw new Error(actionResult.error || "Failed to generate watch order");
    }
    if (isBuildPhase()) buildFailureCircuit.recordSuccess();
    result = actionResult.data.dataV2;
  } catch (e) {
    if (isBuildPhase() && e instanceof DeadlineExceededError) {
      buildFailureCircuit.recordFailure();
    }
    console.error(`Failed to generate SEO page for ${franchise.name}:`, e);
    const curated = findCuratedFranchise(franchise.name);
    if (curated) {
      result = curatedToV2Result(curated);
      result.warnings = [
        "Served from curated ground truth — live data enrichment is temporarily unavailable.",
      ];
      console.log(`🛟 Curated fallback rendered for slug page: ${franchise.name}`);
    } else if (isBuildPhase()) {
      // Build-time generation failure must not fail the whole build
      // (spike: throwing during prerender does). Render the direct-answer
      // shell below; ISR revalidation replaces it with the full guide.
      console.warn(`Build-time generation unavailable for ${franchise.name}; prerendering shell for ISR replacement.`);
      result = null;
    } else if (decideColdFailure({ hasCuratedFallback: false }) === "throw") {
      // Cold failure with no curated fallback: throw to error.tsx.
      // Spike-verified (see src/lib/cold-failure.ts): HTTP 500, no-store,
      // non-indexable, retryable — never an indexable thin 200, and a 500
      // does not drop an already-indexed page the way a 404 would.
      // generateMetadata cannot know generation failed, but the error
      // response replaces the document, so no indexable page is served.
      throw new Error(
        `Watch order for ${franchise.name} is temporarily unavailable. Please try again in a few minutes.`
      );
    }
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://aniwatchorder.cc";
  const canonicalUrl = `${siteUrl}/watch-order/${franchise.slug}`;
  const premiere = (await getPremiereDateForAnilistId(franchise.anilistId).catch(() => null))
    ?? premiereDateFromNews(getNews().items, franchise.slug);

  if (!result) {
    // Build-phase shell (see caching note above). Real content only:
    // H1, description, editorial direct answer where available, honest
    // status. No counts, no schema totals, no fake timeline.
    return (
      <main className="min-h-dvh relative flex flex-col">
        <div className="max-w-6xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-10">
          <div className="mb-12 text-center lg:grid lg:grid-cols-[minmax(0,1fr)_16rem] lg:items-start lg:gap-10 lg:text-left">
            <h1 className="page-title sm: font-black tracking-tight text-[#f4efe6] mb-4">{franchise.h1}</h1>
            <p className="body-copy max-w-2xl mx-auto sm:text-base lg:mx-0">{franchise.description}</p>
          </div>
          <section aria-label="Direct answer" className="mx-auto max-w-3xl rounded-2xl border border-chrono-border/30 bg-chrono-surface/30 p-5 text-left">
            <p className="text-sm leading-6 text-chrono-text-muted">
              {editorialGuide ? editorialGuide.intro : `Start with the ${franchise.name} entry order in the full guide below when it loads: entries are tagged Essential, Recommended, Optional, or Skip, with filler ranges marked so you can refuse them.`}
            </p>
            <p className="mt-3 text-xs font-semibold text-white">
              Auto-generated guide — built from AniList relation data, not yet human-reviewed.
            </p>
            <div role="alert" className="mt-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs leading-5 text-amber-200">
              <strong>Heads up:</strong> the full timeline is temporarily unavailable while live data recovers. It regenerates automatically — check back shortly.
            </div>
            <p className="mt-3 text-xs text-chrono-text-dim">
              Watch-order guides &amp; filler lists only — no video streams.
            </p>
          </section>
          <GuideEnrichmentSection slug={slug} hasCalculator={false} showDescription={false} />
        </div>
      </main>
    );
  }

  // Degraded/partial results: totals are not complete counts and must not
  // be asserted in structured data or the visible FAQ.
  const degraded = isDegradedResult({
    provider: result.aiProvider,
    warnings: result.warnings,
  });

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": [
      {
        "@type": "Question",
        "name": `What is the correct order to watch ${franchise.name}?`,
        "acceptedAnswer": {
          "@type": "Answer",
          "text": `MyAniWatchOrder recommends using the ${result.paths[0]?.name || 'Optimal'} path to preserve story reveals and skip filler. The complete guide and timeline are provided above.`
        }
      },
      ...(degraded
        ? []
        : [
            {
              "@type": "Question",
              "name": `How many episodes are in ${franchise.name}?`,
              "acceptedAnswer": {
                "@type": "Answer",
                "text": `There are ${result.totalEpisodes} watchable episodes across ${result.totalEntries} entries in this franchise, taking approximately ${result.totalDuration} to complete.`
              }
            },
          ])
    ]
  };
  
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      {
        "@type": "ListItem",
        "position": 1,
        "name": "Home",
        "item": siteUrl
      },
      {
        "@type": "ListItem",
        "position": 2,
        "name": "Watch Orders",
        "item": `${siteUrl}/watch-order`
      },
      {
        "@type": "ListItem",
        "position": 3,
        "name": franchise.name,
        "item": canonicalUrl
      }
    ]
  };

  // Tells Google which image to prefer for search-result thumbnails
  // (ogImageUrl lives in generateMetadata scope — rebuild it here with
  // the same construction, using the franchise's coverImage)
  const schemaCoverParam = franchise.coverImage ? `&cover=${encodeURIComponent(franchise.coverImage)}` : "";
  const schemaImageUrl = degraded
    ? `${siteUrl}/api/og?franchise=${encodeURIComponent(franchise.name)}&tier=Essential${schemaCoverParam}`
    : `${siteUrl}/api/og?franchise=${encodeURIComponent(franchise.name)}&entries=${result.totalEntries}&hours=${Math.round(result.totalDurationMinutes / 60)}&tier=Essential${schemaCoverParam}`;
  const imageSchema = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "url": canonicalUrl,
    "primaryImageOfPage": {
      "@type": "ImageObject",
      "url": schemaImageUrl,
      "width": 1200,
      "height": 630,
    },
  };
  const matchingFillerGuide = FILLER_LISTS.find((f) => f.watchOrderSlug === slug || f.slug === slug);
  // Per-entry covers: curated entries carry empty imageUrl, so batch-fetch
  // AniList covers by id (Redis-cached, fail-soft to no thumb).
  const entryIds = (result.paths[0]?.groups ?? [])
    .flatMap((g) => g.entries)
    .map((e) => e.anilistId)
    .filter((id): id is number => typeof id === "number");
  const entryCovers = await getBatchMediaImages(entryIds).catch(() => ({} as Record<number, string>));
  return (
    <main className="min-h-dvh relative flex flex-col">
      <div className="relative z-40 border-b sm:sticky sm:top-16 border-white/10 bg-black/90 backdrop-blur">
        <div className="mx-auto flex h-[52px] w-full max-w-6xl items-center gap-2 overflow-x-auto whitespace-nowrap px-4 sm:px-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <Link href="/watch-order" className="inline-flex min-h-[44px] shrink-0 items-center gap-2 text-sm font-semibold text-[#a8a3b8] hover:text-white transition-colors">
            <ArrowLeft className="w-4 h-4" />
            Guides
          </Link>
          <a href="#order" className="inline-flex min-h-[44px] shrink-0 items-center rounded-full border border-white/15 px-4 text-sm font-bold text-zinc-200 hover:border-white/40 hover:text-white">Order</a>
          <a href="#catch-up" className="inline-flex min-h-[44px] shrink-0 items-center rounded-full border border-white/15 px-4 text-sm font-bold text-zinc-200 hover:border-white/40 hover:text-white">Catch-up</a>
          {debateForSlug(slug) && <a href="#debate" className="inline-flex min-h-[44px] shrink-0 items-center rounded-full border border-white/15 px-4 text-sm font-bold text-zinc-200 hover:border-white/40 hover:text-white">Debate</a>}
          <a href="#faq" className="inline-flex min-h-[44px] shrink-0 items-center rounded-full border border-white/15 px-4 text-sm font-bold text-zinc-200 hover:border-white/40 hover:text-white">FAQ</a>
          <span aria-hidden className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-black to-transparent sm:hidden" />
          {matchingFillerGuide && (
            <Link
              href={`/filler-list/${matchingFillerGuide.slug}`}
              className="inline-flex min-h-[44px] shrink-0 items-center rounded-full border border-white/15 px-4 text-sm font-bold text-zinc-200 hover:text-white transition-colors"
            >
              Episode Filler List →
            </Link>
          )}
        </div>
      </div>

      <div className="max-w-6xl mx-auto w-full px-4 sm:px-6 py-10 sm:py-14">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(imageSchema) }}
        />

        <div className="mb-8 grid min-w-0 items-start gap-6 text-center lg:grid-cols-[1fr_260px] lg:text-left">
          <div className="min-w-0">
          <h1 className="page-title sm: font-black tracking-tight text-[#f4efe6] mb-4">
            {franchise.h1}
          </h1>
          <p className="body-copy max-w-2xl mx-auto sm:text-base lg:mx-0">
            {franchise.description} Entry order, skip tiers, and episode counts below.
          </p>
          <dl className="mx-auto mt-5 grid max-w-xl lg:mx-0 grid-cols-3 gap-3 text-center">
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-4 shadow-lg shadow-black/30"><dt className="text-xs font-black uppercase tracking-widest text-zinc-400">Entries</dt><dd className="mt-1 text-2xl font-black text-white">{result.totalEntries}</dd></div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-4 shadow-lg shadow-black/30"><dt className="text-xs font-black uppercase tracking-widest text-zinc-400">Episodes</dt><dd className="mt-1 text-2xl font-black text-white">{result.totalEpisodes}</dd></div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-4 shadow-lg shadow-black/30"><dt className="text-xs font-black uppercase tracking-widest text-zinc-400">Runtime</dt><dd className="mt-1 text-2xl font-black text-[#f5a623]">{result.totalDuration}</dd></div>
          </dl>
          <div className="mt-5 flex w-full min-w-0 flex-col items-center gap-4 lg:items-start">
            <WatchlistButton slug={franchise.slug} anilistId={franchise.anilistId} title={franchise.name} coverImage={franchise.coverImage} />
            <ShareBar title={`${franchise.name} watch order — settled, spoiler-safe`} url={`https://aniwatchorder.cc/watch-order/${franchise.slug}`} />
          </div>
          </div>
          {franchise.coverImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={franchise.coverImage} alt={`${franchise.name} cover`} className="mx-auto aspect-[3/4] w-40 lg:w-full rounded-3xl object-cover shadow-2xl shadow-black/60 ring-1 ring-white/20 sm:w-64" />
          ) : null}
        </div>

        {(() => {
          const isCurated = Boolean(findCuratedFranchise(franchise.name));
          const firstEntry = result.paths[0]?.groups?.flatMap((g) => g.entries)?.[0];
          const debateLine = debateLineFor(franchise.name);
          return (
            <section
              aria-label="Direct answer"
              className="mx-auto mb-10 max-w-3xl rounded-2xl border border-chrono-border/30 bg-chrono-surface/30 p-5 text-left"
            >
              <p className="text-sm leading-6 text-chrono-text-muted">
                {editorialGuide
                  ? editorialGuide.intro
                  : firstEntry
                    ? degraded
                      ? `Start with ${firstEntry.title}. The ${franchise.name} order below tags each entry Essential, Recommended, Optional, or Skip. Totals are omitted while this guide is in a degraded state.`
                      : `Start with ${firstEntry.title}. The full ${franchise.name} order below covers ${result.totalEntries} entries and ${result.totalEpisodes} episodes (${result.totalDuration}), with each entry tagged Essential, Recommended, Optional, or Skip.`
                    : franchise.description}
              </p>
              {debateLine && (
                <p className="mt-2 text-sm leading-6 text-chrono-text-muted">{debateLine}</p>
              )}
              <p className="mt-3 text-xs font-semibold text-white">
                {isCurated
                  ? "Human-curated guide — route checked against AniList relation data and community consensus."
                  : "Auto-generated guide — built from AniList relation data, not yet human-reviewed."}
              </p>
              <p className="mt-1 text-xs text-chrono-text-dim">
                Checked against AniList{isCurated ? " + fan route notes" : ""}.{" "}
                <Link href="/methodology" className="font-bold text-chrono-primary hover:underline">
                  How this guide is built
                </Link>
                . Watch-order guides &amp; filler lists only — no video streams.
              </p>
              {result.warnings?.length > 0 && (
                <div
                  role="alert"
                  className="mt-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs leading-5 text-amber-200"
                >
                  <strong>Heads up:</strong> {result.warnings.join(" ")}
                </div>
              )}
            </section>
          );
        })()}

        <div id="order" className="scroll-mt-20 sm:scroll-mt-[124px]">
        <ErrorBoundary>
          <FlowchartV2 data={result} timeBudget="regular" />
        </ErrorBoundary>
        </div>

        {/* Compact SSR watch-order table + hide-titles spoiler toggle.
            Rendered to HTML on the server; every entry is crawlable. */}
        {result.paths[0]?.groups?.length > 0 && (
          <CompactOrderTable
            franchiseName={franchise.name}
            pathName={result.paths[0].name}
            totalEntries={result.totalEntries}
            totalEpisodes={result.totalEpisodes}
            totalDuration={result.totalDuration}
            entries={result.paths[0].groups
              .flatMap((g) => g.entries)
              .map((entry) => ({
                id: entry.id,
                title: entry.title,
                coverImage: entry.imageUrl || entry.coverImage?.large || entry.coverImage?.medium || (entry.anilistId ? entryCovers[entry.anilistId] : undefined),
                format: entry.format,
                episodeCount: entry.episodeCount,
                episodeRange: entry.episodeRange,
                tier: entry.tier,
                note: entry.whyWatch || entry.tierReason,
                arcRanges: entry.innerOrder?.ranges?.length
                  ? entry.innerOrder.ranges
                      .slice(0, 12)
                      .map((r) => `Ep ${r.start}-${r.end} (${r.type})`)
                      .join(" · ")
                  : undefined,
              }))}
          />
        )}

        {/* Catch-Up Bridge: drop-off point → minimum-canon path. */}
        {result.paths[0]?.groups?.length > 0 && (
          <CatchUpBridge
            franchiseName={franchise.name}
            slug={slug}
            entries={result.paths[0].groups
              .flatMap((g) => g.entries)
              .map((entry) => ({
                id: entry.id,
                title: entry.title,
                format: entry.format,
                episodeCount: entry.episodeCount,
                durationMinutes: entry.durationMinutes,
                tier: entry.tier,
                isFiller: entry.isFiller,
                innerOrder: entry.innerOrder
                  ? {
                      totalEpisodes: entry.innerOrder.totalEpisodes,
                      canonEpisodes: entry.innerOrder.canonEpisodes,
                      fillerEpisodes: entry.innerOrder.fillerEpisodes,
                      ranges: entry.innerOrder.ranges?.map((r) => ({
                        start: r.start,
                        end: r.end,
                        type: r.type,
                      })),
                    }
                  : undefined,
              }))}
          />
        )}


        {/* Catch-Up Deadline: can you finish before the sequel drops? */}
        {result.paths[0]?.groups?.length > 0 && result.totalEpisodes > 0 && (
          <div id="catch-up" className="scroll-mt-20 sm:scroll-mt-[124px]">
          <CatchUpCalculator
            franchiseName={franchise.name}
            totalEpisodes={result.totalEpisodes}
            fillerEpisodes={result.paths[0].groups
              .flatMap((g) => g.entries)
              .reduce(
                (sum, entry) =>
                  sum +
                  (entry.innerOrder?.fillerEpisodes ??
                    (entry.isFiller ? (entry.episodeCount ?? 0) : 0)),
                0,
              )}
            initialPremiereDate={premiere?.date ?? ""}
            premiereSourceLabel={premiere?.label ?? null}
          />
          </div>
        )}

        {/* Order Debate Diff for contested curated franchises.
            Summary, camps, and divergence points are in the initial HTML. */}
        {(() => {
          const debate = debateForSlug(slug);
          if (!debate) return null;
          // Strip spoilerNotes before they reach the client component so
          // they never appear in initial HTML / RSC payload.
          const { divergences, ...rest } = debate;
          const publicDebate = {
            ...rest,
            divergences: divergences.map(({ point, detail }) => ({
              point,
              detail,
            })),
          };
          return (
            <div id="debate" className="scroll-mt-20 sm:scroll-mt-[124px]"><OrderDebateDiff debate={publicDebate} canonicalUrl={canonicalUrl} /></div>
          );
        })()}

        {editorialGuide && <EditorialGuideSection guide={editorialGuide} />}
        <GuideEnrichmentSection slug={slug} />

        <p className="mx-auto mt-10 max-w-3xl text-center text-xs leading-6 text-chrono-text-dim">
          Learn how this guide is assembled from source data and validated routes in our{" "}
          <Link href="/methodology" className="font-bold text-chrono-primary hover:underline">
            watch-order methodology
          </Link>.
        </p>

        {/* Visible FAQ for LLM Ingestion */}
        <div id="faq" className="max-w-3xl mx-auto mt-16 space-y-6 scroll-mt-20 sm:scroll-mt-[124px]">
          <h2 className="text-2xl font-bold text-white text-center">Frequently Asked Questions</h2>
          <div className="space-y-4">
            <div className="glass-card p-5 rounded-xl border border-chrono-border/30">
              <h3 className="font-bold text-white mb-2">What is the best watch order for {franchise.name}?</h3>
              <p className="text-sm text-chrono-text-muted">
                MyAniWatchOrder recommends the {result.paths[0]?.name || "Optimal"} path. This order preserves major story reveals and character development arcs. The complete guide and interactive timeline are provided above.
              </p>
            </div>
            {!degraded && (
              <div className="glass-card p-5 rounded-xl border border-chrono-border/30">
                <h3 className="font-bold text-white mb-2">How many episodes are in {franchise.name}?</h3>
                <p className="text-sm text-chrono-text-muted">
                  The franchise contains {result.totalEpisodes} watchable episodes across {result.totalEntries} entries, taking approximately {result.totalDuration} to complete.
                </p>
              </div>
            )}
            <div className="glass-card p-5 rounded-xl border border-chrono-border/30">
              <h3 className="font-bold text-white mb-2">Can I skip filler in {franchise.name}?</h3>
              <p className="text-sm text-chrono-text-muted">
                Yes. Entries are tagged Essential, Recommended, Optional, or Skip. All tiers are shown by default so you see the complete map — toggle off &ldquo;Skip&rdquo; or &ldquo;Optional&rdquo; in the timeline filters above to hide non-essential entries{matchingFillerGuide ? ", or open the episode-by-episode filler list linked in the header" : ""}.
              </p>
            </div>
          </div>
          {editorialGuide?.related[0] && (
            <p className="text-center text-xs text-chrono-text-dim">
              Still comparing routes? Read the{" "}
              <Link href={`/watch-order/${editorialGuide.related[0].slug}`} className="font-bold text-chrono-primary hover:underline">
                {editorialGuide.related[0].label}
              </Link>.
            </p>
          )}
        </div>

        <nav aria-label="Related guides" className="mx-auto mt-14 max-w-3xl space-y-3">
          <h2 className="text-lg font-bold text-white">Related guides</h2>
          <ul className="flex flex-wrap gap-2">
            {[
              ...fillerLinksForFranchise(slug),
              { href: "/watch-order", label: "All watch order guides" },
              { href: "/filler-list", label: "All filler lists" },
              ...seasonLinks(getCurrentSeasonSlug(), getPreviousSeasonSlug()),
              ...relatedFranchiseLinks(slug, 6),
            ].map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="inline-flex min-h-[44px] items-center rounded-full border border-chrono-border/40 bg-white/5 px-4 text-sm font-semibold text-chrono-text-muted hover:text-white hover:border-chrono-primary/50 transition-colors"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </main>
  );
}
