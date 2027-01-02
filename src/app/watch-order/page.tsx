import { calendarYear } from "@/lib/dynamic-date";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Compass, Layers } from "lucide-react";
import { SEO_FRANCHISES } from "@/lib/seo/franchises";
import { SEO_TIERS } from "@/lib/seo/tiers";
import { SuggestionImage } from "@/components/SuggestionImage";
import { faqSchema } from "@/lib/seo/answers";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://aniwatchorder.cc";

export const metadata: Metadata = {
  title: `All Anime Watch Order Guides (${calendarYear()})`,
  description:
    "Spoiler-safe watch order guides for Fate, Monogatari, Gundam, One Piece, Naruto, Bleach, Steins;Gate, and 30 more franchises — with filler skip tiers.",
  alternates: { canonical: `${siteUrl}/watch-order` },
  openGraph: {
    title: "All Anime Watch Order Guides · MyAniWatchOrder",
    description:
      "Spoiler-safe watch order guides, filler skip tiers, and chronological vs release-order breakdowns.",
    url: `${siteUrl}/watch-order`,
    type: "website",
    images: [
      {
        url: `${siteUrl}/api/og?franchise=${encodeURIComponent("Anime Watch Order Guides")}&entries=${SEO_FRANCHISES.length}&tier=Guides`,
        width: 1200,
        height: 630,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "All Anime Watch Order Guides · MyAniWatchOrder",
    description:
      "Spoiler-safe watch order guides, filler skip tiers, and chronological vs release-order breakdowns.",
    images: [
      `${siteUrl}/api/og?franchise=${encodeURIComponent("Anime Watch Order Guides")}&entries=${SEO_FRANCHISES.length}&tier=Guides`,
    ],
  },
};

export default function WatchOrderDirectoryPage() {
  const tierSlugs = new Set(SEO_TIERS.flatMap((t) => t.anime.map((a) => a.slug).filter(Boolean)));
  const additionalFranchises = SEO_FRANCHISES.filter((f) => !tierSlugs.has(f.slug));

  return (
    <main className="min-h-dvh relative flex flex-col">
      <div className="relative z-40 sm:sticky sm:top-16 bg-background/80 border-b border-chrono-border/20">
        <div className="max-w-5xl mx-auto w-full px-4 py-3 flex items-center justify-between gap-4">
          <Link href="/" className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-[#a8a3b8] hover:text-white transition-colors">
            <ArrowLeft className="w-4 h-4" />
            Back to MyAniWatchOrder
          </Link>
          <Link href="/filler-list" className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-chrono-primary hover:text-white transition-colors bg-chrono-primary/10 px-4 rounded-md border border-chrono-primary/20">
            <Layers className="w-3.5 h-3.5" />
            Filler Lists
          </Link>
        </div>
      </div>

      <div className="max-w-5xl mx-auto w-full px-4 sm:px-6 py-10 sm:py-14 space-y-12">
        <form action="/search" method="get" role="search" className="flex rounded-lg border border-chrono-border/40 bg-chrono-surface/70 shadow-[6px_6px_0_#000]"><input name="q" type="search" placeholder="Search an anime…" aria-label="Search an anime" className="min-h-[52px] w-full bg-transparent px-4 text-base text-white placeholder:text-zinc-500 outline-none" /><button type="submit" className="shrink-0 bg-[#e63b2e] px-5 font-bold text-white">Search</button></form>
        <header className="space-y-3">
          <p className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-[0.2em] text-chrono-primary">
            <Compass className="w-3.5 h-3.5" /> Franchise Directory
          </p>
          <h1 className="page-title sm: font-extrabold tracking-tight text-white">
            Anime Watch Order Guides
          </h1>
          <p className="text-sm sm:text-base text-chrono-text-muted max-w-2xl leading-relaxed">
            Default routes are spoiler-safe; every entry is tagged Essential, Recommended, Optional, or Skip. Built from AniList relation data, with curated routes where the fandom argues. Watch-order guides & filler lists only — no video streams.
          </p>
        </header>

        <section aria-label="Most confusing watch orders" className="space-y-4">
          <h2 className="text-xl font-bold text-white">Which anime have the most confusing watch order?</h2>
          <p className="max-w-3xl text-sm leading-6 text-chrono-text-muted">
            Fate, Monogatari, Gundam, Steins;Gate, Haruhi and Evangelion top every &ldquo;what order do I
            watch this in?&rdquo; thread: split routes, novel versus release order, parallel timelines and
            movies that retell or continue the story. Each guide below settles one fight with a spoiler-safe
            route, skip tiers and episode counts — start there, not with a random Reddit comment.
          </p>
          <div className="flex flex-wrap gap-2">
            {[["Fate: Zero or UBW first?", "/watch-order/fate-series"], ["Monogatari order?", "/watch-order/monogatari-series"], ["Steins;Gate 0 when?", "/watch-order/steins-gate"], ["Gundam UC route", "/watch-order/gundam-uc"], ["Haruhi broadcast vs chronological", "/watch-order/haruhi-suzumiya"], ["Evangelion + Rebuild", "/watch-order/neon-genesis-evangelion"], ["Finished Fate? Watch next", "/similar/fate-series"], ["Deep-filter library", "/discover#deep-library"]].map(([label, href]) => (
              <Link key={href} href={href} className="inline-flex min-h-[44px] items-center rounded-md border-2 border-white/20 px-4 font-mono text-xs font-bold uppercase tracking-wide text-zinc-200 hover:border-white/50">{label}</Link>
            ))}
          </div>
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema([
            { q: "What order should I watch anime with confusing timelines in?", a: "Use the franchise guide: routes are spoiler-safe by default, entries are tagged Essential, Recommended, Optional or Skip, and debate franchises show both camps with the receipts for each." },
            { q: "Release order or chronological order — which is better?", a: "Release order preserves reveals the way audiences first got them; chronological order suits rewatches. Guides here default to spoiler-safe release-aware routes and flag where chronological viewing spoils twists." },
          ])) }} />
        </section>

        {SEO_TIERS.map((tier) => (
          <section key={tier.id} className="space-y-4">
            <div>
              <h2 className="text-xl font-bold text-white">{tier.name}</h2>
              <p className="text-xs text-chrono-text-dim mt-1">{tier.description}</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {tier.anime.map((item) => {
                const franchise = SEO_FRANCHISES.find((f) => f.slug === item.slug);
                if (!franchise) return null;
                return (
                  <Link
                    key={franchise.slug}
                    href={`/watch-order/${franchise.slug}`}
                    className="ticket-card p-3.5 flex items-center gap-3 border border-chrono-border/30 hover:border-chrono-primary/50 transition-all group"
                  >
                    <div className="w-12 h-16 rounded-lg overflow-hidden bg-chrono-surface shrink-0 border border-white/10">
                      <SuggestionImage
                        src={franchise.coverImage}
                        alt={franchise.name}
                        franchise={franchise.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="text-xs font-black uppercase tracking-wider text-chrono-primary">
                        {item.tag}
                      </span>
                      <h3 className="text-sm font-bold text-white group-hover:text-chrono-primary transition-colors truncate">
                        {franchise.name}
                      </h3>
                      <p className="text-xs text-chrono-text-dim line-clamp-2 mt-0.5">
                        {franchise.description}
                      </p>
                    </div>
                    <ArrowRight className="w-4 h-4 text-chrono-text-dim group-hover:text-chrono-primary shrink-0" />
                  </Link>
                );
              })}
            </div>
          </section>
        ))}

        {additionalFranchises.length > 0 && (
          <section className="space-y-4">
            <h2 className="text-xl font-bold text-white">More Complex &amp; Multi-Season Guides</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {additionalFranchises.map((franchise) => (
                <Link
                  key={franchise.slug}
                  href={`/watch-order/${franchise.slug}`}
                  className="ticket-card p-3.5 flex items-center gap-3 border border-chrono-border/30 hover:border-chrono-primary/50 transition-all group"
                >
                  <div className="w-12 h-16 rounded-lg overflow-hidden bg-chrono-surface shrink-0 border border-white/10">
                    <SuggestionImage
                      src={franchise.coverImage}
                      alt={franchise.name}
                      franchise={franchise.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-bold text-white group-hover:text-chrono-primary transition-colors truncate">
                      {franchise.name}
                    </h3>
                    <p className="text-xs text-chrono-text-dim line-clamp-2 mt-0.5">
                      {franchise.description}
                    </p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-chrono-text-dim group-hover:text-chrono-primary shrink-0" />
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
