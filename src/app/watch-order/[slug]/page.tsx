import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { SEO_FRANCHISES, getFranchiseBySlug } from "@/lib/seo/franchises";
import { findCuratedFranchise, curatedToV2Result } from "@/lib/knowledge/curated-franchises";
import { generateWatchOrderAction } from "@/app/actions";
import FlowchartV2 from "@/components/FlowchartV2";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { Compass } from "lucide-react";
import { getEditorialGuide } from "@/lib/seo/editorial-guides";
import { EditorialGuideSection } from "@/components/EditorialGuideSection";
import { FILLER_LISTS } from "@/lib/seo/filler-lists";

// ISR: page renders at build time (or first request), then re-renders
// at most every 6 hours. Googlebot gets instant HTML from the cache.
// The action's internal Redis cache (7-day TTL) handles data freshness.
export const revalidate = 21600;
export const dynamicParams = true;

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

  const ogCoverParam = franchise.coverImage ? `&cover=${encodeURIComponent(franchise.coverImage)}` : "";
  const ogImageUrl = `${siteUrl}/api/og?franchise=${encodeURIComponent(franchise.name)}${statsParams}&tier=Essential${ogCoverParam}`;

  return {
    title: franchise.h1,
    description: franchise.description,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title: franchise.h1,
      description: franchise.description,
      url: canonicalUrl,
      type: "article",
      images: [{ url: ogImageUrl }],
    },
    twitter: {
      card: "summary_large_image",
      title: franchise.h1,
      description: franchise.description,
      images: [{ url: ogImageUrl }],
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
    const actionResult = await generateWatchOrderAction({
      animeName: franchise.name,
      anilistId: franchise.anilistId,
      scope: "franchise",
      preferences: defaultPrefs,
    });
    
    if (!actionResult.success) {
      throw new Error(actionResult.error || "Failed to generate watch order");
    }
    result = actionResult.data.dataV2;
  } catch (e) {
    console.error(`Failed to generate SEO page for ${franchise.name}:`, e);
    const curated = findCuratedFranchise(franchise.name);
    if (curated) {
      result = curatedToV2Result(curated);
      result.warnings = [
        "Served from curated ground truth — live data enrichment is temporarily unavailable.",
      ];
      console.log(`🛟 Curated fallback rendered for slug page: ${franchise.name}`);
    } else {
      return (
        <main className="min-h-dvh relative flex flex-col">
          <div className="sticky top-0 z-50 bg-background/80 backdrop-blur-xl border-b border-chrono-border/20">
            <div className="max-w-5xl mx-auto w-full px-4 py-3">
              <div className="flex items-center gap-4">
                <Link href="/" className="inline-flex items-center gap-2 text-xs font-semibold text-[#a8a3b8] hover:text-white transition-colors">
                  <ArrowLeft className="w-4 h-4" />
                  Back to Home
                </Link>
                <Link href="/?tab=discover" className="inline-flex items-center gap-1.5 text-xs font-semibold text-chrono-primary hover:text-white transition-colors bg-chrono-primary/10 px-3 py-1 rounded-full border border-chrono-primary/20">
                  <Compass className="w-3.5 h-3.5" />
                  Discover
                </Link>
              </div>
            </div>
          </div>
          <div className="max-w-4xl mx-auto px-4 py-16 text-center">
            <h1 className="text-3xl font-extrabold mb-4">{franchise.h1}</h1>
            <p className="text-chrono-text-muted">We're currently calculating the optimal path for this franchise. Please check back shortly.</p>
          </div>
        </main>
      );
    }
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://aniwatchorder.cc";
  const canonicalUrl = `${siteUrl}/watch-order/${franchise.slug}`;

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
      {
        "@type": "Question",
        "name": `How many episodes are in ${franchise.name}?`,
        "acceptedAnswer": {
          "@type": "Answer",
          "text": `There are ${result.totalEpisodes} watchable episodes across ${result.totalEntries} entries in this franchise, taking approximately ${result.totalDuration} to complete.`
        }
      }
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
  const schemaImageUrl = `${siteUrl}/api/og?franchise=${encodeURIComponent(franchise.name)}&entries=${result.totalEntries}&hours=${Math.round(result.totalDurationMinutes / 60)}&tier=Essential${schemaCoverParam}`;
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
  return (
    <main className="min-h-dvh relative flex flex-col">
      <div className="sticky top-0 z-50 bg-background/80 backdrop-blur-xl border-b border-chrono-border/20">
        <div className="max-w-5xl mx-auto w-full px-4 py-3 flex items-center justify-between gap-4">
          <Link href="/" className="inline-flex items-center gap-2 text-xs font-semibold text-[#a8a3b8] hover:text-white transition-colors">
            <ArrowLeft className="w-4 h-4" />
            Back to MyAniWatchOrder
          </Link>
          {matchingFillerGuide && (
            <Link
              href={`/filler-list/${matchingFillerGuide.slug}`}
              className="text-xs font-bold text-chrono-primary hover:text-white transition-colors"
            >
              Episode Filler List →
            </Link>
          )}
        </div>
      </div>

      <div className="max-w-5xl mx-auto w-full px-4 sm:px-6 py-10 sm:py-14">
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

        <div className="mb-8 text-center">
          <h1 className="text-3xl sm:text-4xl font-extrabold text-gradient mb-3">
            {franchise.h1}
          </h1>
          <p className="text-chrono-text-muted max-w-2xl mx-auto">
            {franchise.description} Compiled from verified AniList relation graphs and community-tested watch orders.
          </p>
        </div>

        <ErrorBoundary>
          <FlowchartV2 data={result} timeBudget="regular" />
        </ErrorBoundary>

        {/* Full SSR Watch-Order Reference Table — ensures every entry, tier, and filler range is crawlable without JS clicks */}
        {result.paths[0]?.groups?.length > 0 && (
          <section className="max-w-4xl mx-auto mt-14 space-y-4" aria-labelledby="complete-order-table-title">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="complete-order-table-title" className="text-xl font-extrabold text-white">
                Complete {franchise.name} Watch Order ({result.paths[0].name})
              </h2>
              <span className="text-xs text-chrono-text-dim">
                {result.totalEntries} entries · {result.totalEpisodes} episodes · {result.totalDuration}
              </span>
            </div>
            <div className="overflow-x-auto rounded-2xl border border-chrono-border/30 bg-chrono-surface/30">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-chrono-border/25 bg-white/[0.03] text-[10px] uppercase tracking-wider text-chrono-text-dim">
                  <tr>
                    <th className="px-4 py-3">#</th>
                    <th className="px-4 py-3">Title</th>
                    <th className="px-4 py-3">Format</th>
                    <th className="px-4 py-3">Episodes</th>
                    <th className="px-4 py-3">Tier</th>
                    <th className="px-4 py-3">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-chrono-border/15">
                  {result.paths[0].groups
                    .flatMap((g) => g.entries)
                    .map((entry, idx) => (
                      <tr key={`${entry.id}-${idx}`} className="align-top hover:bg-white/[0.02]">
                        <td className="px-4 py-3 font-mono text-chrono-text-dim">{idx + 1}</td>
                        <td className="px-4 py-3 font-bold text-white">{entry.title}</td>
                        <td className="px-4 py-3 text-chrono-text-muted">{entry.format}</td>
                        <td className="px-4 py-3 font-mono text-chrono-text-muted">
                          {entry.episodeRange ? `Eps ${entry.episodeRange}` : `${entry.episodeCount || 1}`}
                        </td>
                        <td className="px-4 py-3 uppercase font-bold text-chrono-primary">{entry.tier}</td>
                        <td className="px-4 py-3 text-chrono-text-dim max-w-md">
                          {entry.whyWatch || entry.tierReason}
                          {entry.innerOrder?.ranges?.length ? (
                            <span className="block mt-1 text-[11px] text-chrono-text-muted">
                              Arcs:{" "}
                              {entry.innerOrder.ranges
                                .slice(0, 12)
                                .map((r) => `Ep ${r.start}-${r.end} (${r.type})`)
                                .join(" · ")}
                            </span>
                          ) : null}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {editorialGuide && <EditorialGuideSection guide={editorialGuide} />}

        <p className="mx-auto mt-10 max-w-3xl text-center text-xs leading-6 text-chrono-text-dim">
          Learn how this guide is assembled from source data and validated routes in our{" "}
          <Link href="/methodology" className="font-bold text-chrono-primary hover:underline">
            watch-order methodology
          </Link>.
        </p>

        {/* Visible FAQ for LLM Ingestion */}
        <div className="max-w-3xl mx-auto mt-16 space-y-6">
          <h2 className="text-2xl font-bold text-white text-center">Frequently Asked Questions</h2>
          <div className="space-y-4">
            <div className="glass-card p-5 rounded-xl border border-chrono-border/30">
              <h3 className="font-bold text-white mb-2">What is the best watch order for {franchise.name}?</h3>
              <p className="text-sm text-chrono-text-muted">
                MyAniWatchOrder recommends the {result.paths[0]?.name || "Optimal"} path. This order preserves major story reveals and character development arcs. The complete guide and interactive timeline are provided above.
              </p>
            </div>
            <div className="glass-card p-5 rounded-xl border border-chrono-border/30">
              <h3 className="font-bold text-white mb-2">How many episodes are in {franchise.name}?</h3>
              <p className="text-sm text-chrono-text-muted">
                The franchise contains {result.totalEpisodes} watchable episodes across {result.totalEntries} entries, taking approximately {result.totalDuration} to complete.
              </p>
            </div>
            <div className="glass-card p-5 rounded-xl border border-chrono-border/30">
              <h3 className="font-bold text-white mb-2">Can I skip filler in {franchise.name}?</h3>
              <p className="text-sm text-chrono-text-muted">
                Yes. MyAniWatchOrder uses a 4-tier Smart Skip system (Essential, Recommended, Optional, Skip). All tiers are shown by default so you see the complete map — toggle off &ldquo;Skip&rdquo; or &ldquo;Optional&rdquo; in the timeline filters above to hide non-essential entries{matchingFillerGuide ? ", or open the episode-by-episode filler list linked in the header" : ""}.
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
      </div>
    </main>
  );
}
