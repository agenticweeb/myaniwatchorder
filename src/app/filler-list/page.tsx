import { calendarYear } from "@/lib/dynamic-date";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Layers } from "lucide-react";
import { FILLER_LISTS } from "@/lib/seo/filler-lists";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://aniwatchorder.cc";

export const metadata: Metadata = {
  title: `Anime Filler Lists & Canon Episode Guides (${calendarYear()})`,
  description:
    "Episode-by-episode filler lists for One Piece, Naruto, Naruto Shippuden, Bleach, Dragon Ball, Gintama, Fairy Tail, and Detective Conan — checked against AnimeFillerList.",
  alternates: { canonical: `${siteUrl}/filler-list` },
  openGraph: {
    title: "Anime Filler Lists & Canon Episode Guides · MyAniWatchOrder",
    description:
      "Episode-by-episode filler lists for One Piece, Naruto, Bleach, Dragon Ball, Gintama, Fairy Tail, and Detective Conan — verified against AnimeFillerList.",
    url: `${siteUrl}/filler-list`,
    type: "website",
    images: [
      {
        url: `${siteUrl}/api/og?franchise=${encodeURIComponent("Anime Filler Lists")}&entries=${FILLER_LISTS.length}&tier=Filler`,
        width: 1200,
        height: 630,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Anime Filler Lists & Canon Episode Guides · MyAniWatchOrder",
    description:
      "Episode-by-episode filler lists, verified against AnimeFillerList.",
    images: [
      `${siteUrl}/api/og?franchise=${encodeURIComponent("Anime Filler Lists")}&entries=${FILLER_LISTS.length}&tier=Filler`,
    ],
  },
};

export default function FillerListDirectoryPage() {
  return (
    <main className="min-h-dvh relative flex flex-col">
      <div className="relative z-40 sm:sticky sm:top-16 bg-background/80 border-b border-chrono-border/20">
        <div className="max-w-5xl mx-auto w-full px-4 py-3 flex items-center justify-between gap-4">
          <Link href="/" className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-[#a8a3b8] hover:text-white transition-colors">
            <ArrowLeft className="w-4 h-4" />
            Back to MyAniWatchOrder
          </Link>
          <Link href="/watch-order" className="inline-flex min-h-[44px] items-center text-sm font-semibold text-chrono-primary hover:underline">
            All Watch Orders
          </Link>
        </div>
      </div>

      <div className="max-w-5xl mx-auto w-full px-4 sm:px-6 py-10 sm:py-14 space-y-8">
        <form action="/search" method="get" role="search" className="flex rounded-lg border border-chrono-border/40 bg-chrono-surface/70 shadow-[6px_6px_0_#000]"><input name="q" type="search" placeholder="Search an anime…" aria-label="Search an anime" className="min-h-[52px] w-full bg-transparent px-4 text-base text-white placeholder:text-zinc-500 outline-none" /><button type="submit" className="shrink-0 bg-[#e63b2e] px-5 font-bold text-white">Search</button></form>
        <header className="space-y-3">
          <p className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-[0.2em] text-chrono-primary">
            <Layers className="w-3.5 h-3.5" /> Episode-Level Guides
          </p>
          <h1 className="page-title sm: font-extrabold tracking-tight text-white">
            Anime Filler Lists &amp; Arc Guides
          </h1>
          <p className="text-sm sm:text-base text-chrono-text-muted max-w-2xl leading-relaxed">
            Exact episode ranges for the long-runners. Skip the filler blocks, keep the arcs that matter. Watch-order guides & filler lists only — no video streams.
          </p>
        </header>

        <Link href="/charts/filler-hall-of-shame" className="block rounded-lg border border-red-400/40 bg-red-400/10 px-5 py-4 hover:border-red-400/70 transition-colors">
          <span className="font-black text-white">🏆 Filler Hall of Shame →</span>
          <span className="mt-1 block text-sm text-zinc-300">Which anime wastes the most of your life? Filler % ranked, hours saved counted.</span>
        </Link>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {FILLER_LISTS.map((item) => {
            const totalArcs = item.arcMap.arcs.length;
            const skippableArcs = item.arcMap.arcs.filter((a) => a.importance === "skippable").length;
            const scatteredFiller = (item.arcMap.fillerRanges ?? []).reduce(
              (sum, r) => sum + Math.max(0, r.endEpisode - r.startEpisode + 1),
              0
            );
            return (
              <Link
                key={item.slug}
                href={`/filler-list/${item.slug}`}
                className="ticket-card p-5 border border-chrono-border/30 hover:border-chrono-primary/50 transition-all group flex flex-col justify-between gap-4"
              >
                <div>
                  <span className="text-xs font-black uppercase tracking-wider text-chrono-primary">
                    {scatteredFiller > 0
                      ? `${totalArcs} eras · ${scatteredFiller} filler episodes flagged`
                      : skippableArcs > 0
                        ? `${totalArcs} arcs · ${skippableArcs} skippable`
                        : `${totalArcs} story arcs · Episode guide`}
                  </span>
                  <h2 className="text-base font-bold text-white group-hover:text-chrono-primary transition-colors mt-1">
                    {skippableArcs > 0 || scatteredFiller > 0
                      ? `${item.arcMap.franchiseName} Filler List`
                      : `${item.arcMap.franchiseName} Arc Guide`}
                  </h2>
                  <p className="text-xs text-chrono-text-dim mt-2 leading-relaxed">
                    {item.description}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-bold text-chrono-primary">
                  View episode ranges <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </main>
  );
}
