import { calendarYear } from "@/lib/dynamic-date";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, CheckCircle2, SkipForward } from "lucide-react";
import { FILLER_LISTS, getFillerListBySlug } from "@/lib/seo/filler-lists";
import { SEO_FRANCHISES } from "@/lib/seo/franchises";
import { WatchlistButton } from "@/components/WatchlistButton";
import {
  relatedFranchiseLinks,
  siblingFillerLinks,
  watchOrderLinkForFiller,
} from "@/lib/seo/internal-links";
import { faqSchema } from "@/lib/seo/answers";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://aniwatchorder.cc";

export const revalidate = 86400;
export const dynamicParams = false;

export function generateStaticParams() {
  return FILLER_LISTS.map((item) => ({ slug: item.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const entry = getFillerListBySlug(slug);
  if (!entry) return {};
  const title = `${entry.arcMap.franchiseName} Filler List & Canon Episode Guide (${calendarYear()})`;
  const canonical = `${siteUrl}/filler-list/${entry.slug}`;
  const skippableEpisodes =
    entry.arcMap.arcs
      .filter((a) => a.importance === "skippable")
      .reduce((sum, a) => sum + countEpisodes(a.ranges), 0) +
    countEpisodes(entry.arcMap.fillerRanges ?? []);
  const savedHours = Math.round((skippableEpisodes * 24) / 60);
  const ogImageUrl =
    `${siteUrl}/api/og?franchise=${encodeURIComponent(`${entry.arcMap.franchiseName} Filler List`)}` +
    `&entries=${entry.arcMap.arcs.length}` +
    (savedHours > 0 ? `&hours=${savedHours}` : "") +
    `&tier=Filler`;
  return {
    title,
    description: entry.description,
    alternates: { canonical },
    openGraph: {
      title,
      description: entry.description,
      url: canonical,
      type: "article",
      images: [{ url: ogImageUrl, width: 1200, height: 630 }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: entry.description,
      images: [ogImageUrl],
    },
  };
}

function countEpisodes(ranges: Array<{ startEpisode: number; endEpisode: number }>) {
  return ranges.reduce((sum, r) => {
    if (!Number.isFinite(r.endEpisode)) return sum + 1;
    return sum + Math.max(0, r.endEpisode - r.startEpisode + 1);
  }, 0);
}

export default async function FillerListPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const entry = getFillerListBySlug(slug);
  if (!entry) notFound();

  const { arcMap } = entry;
  const sortedArcs = [...arcMap.arcs].sort((a, b) => a.order - b.order);
  const hasOngoingRange = sortedArcs.some((a) =>
    a.ranges.some((r) => !Number.isFinite(r.endEpisode))
  );
  const checkedArcs = sortedArcs.filter((a) => a.importance !== "unverified");
  const uncheckedArcs = sortedArcs.filter((a) => a.importance === "unverified");
  const arcEpisodes = checkedArcs.reduce((sum, a) => sum + countEpisodes(a.ranges), 0);
  // Counts are based on checked episodes only. Aired-but-unchecked tails
  // (e.g. One Piece 1,169-1,180) are listed separately, never in the base.
  const totalEpisodes = arcMap.fillerVerifiedThrough ?? arcEpisodes;
  const uncheckedLabel = uncheckedArcs.length
    ? uncheckedArcs
        .flatMap((a) => a.ranges)
        .map((r) => `episodes ${r.startEpisode.toLocaleString()}–${r.endEpisode.toLocaleString()}`)
        .join(", ")
    : null;
  const scatteredFillerEpisodes = countEpisodes(arcMap.fillerRanges ?? []);
  const skippableEpisodes =
    checkedArcs
      .filter((a) => a.importance === "skippable")
      .reduce((sum, a) => sum + countEpisodes(a.ranges), 0) +
    scatteredFillerEpisodes;
  const fillerPct = totalEpisodes > 0 ? Math.round((skippableEpisodes / totalEpisodes) * 1000) / 10 : 0;

  return (
    <main className="min-h-dvh relative flex flex-col">
      <div className="relative z-40 sm:sticky sm:top-16 bg-background/80 border-b border-chrono-border/20">
        <div className="max-w-5xl mx-auto w-full px-4 py-3 flex items-center justify-between gap-4">
          <Link href="/filler-list" className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-[#a8a3b8] hover:text-white transition-colors">
            <ArrowLeft className="w-4 h-4" />
            All Filler Lists
          </Link>
          {entry.watchOrderSlug && (
            <Link
              href={`/watch-order/${entry.watchOrderSlug}`}
              className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-bold text-chrono-primary hover:text-white transition-colors"
            >
              Full Watch Order <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>
      </div>

      <div className="max-w-4xl mx-auto w-full px-4 sm:px-6 py-10 sm:py-14 space-y-8">
        <header className="space-y-3">
          <p className="text-xs font-black uppercase tracking-[0.22em] text-chrono-primary">
            Arc &amp; filler breakdown · Updated {arcMap.updatedAt}
          </p>
          <h1 className="page-title sm: font-extrabold tracking-tight text-white">
            {skippableEpisodes > 0
              ? `${arcMap.franchiseName} Filler List & Canon Guide`
              : `${arcMap.franchiseName} Arc & Episode Guide`}
          </h1>
          <p className="text-sm sm:text-base text-chrono-text-muted leading-relaxed">
            {entry.description}
          </p>
          <section aria-label="Direct answer" className="rounded-lg border-2 border-[#f2ead9]/25 bg-white/[0.03] p-5">
            <h2 className="text-lg font-bold text-white">Which {arcMap.franchiseName} episodes can I skip?</h2>
            <p className="mt-2 text-sm leading-6 text-zinc-300">
              {skippableEpisodes > 0
                ? `Skip ${skippableEpisodes.toLocaleString()} filler episodes (${fillerPct}% of the ${totalEpisodes.toLocaleString()} checked episodes) and keep the ${Math.max(0, totalEpisodes - skippableEpisodes).toLocaleString()} core and recommended ones below.${uncheckedLabel ? ` Separately, ${uncheckedLabel} have aired but are unchecked — not counted as canon or filler.` : ""} Every arc is labelled canon, recommended or skippable with exact episode ranges, so you refuse padding without losing plot, character beats or reveals.`
                : `No verified skippable filler is mapped for ${arcMap.franchiseName} yet, so this page is an arc landmark guide, not a skip list. We never crown a series zero-percent filler without an episode-checked map — when verification lands, exact ranges will appear here with the same receipts.`}
            </p>
          </section>
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema([
            { q: `Which ${arcMap.franchiseName} episodes are filler?`, a: skippableEpisodes > 0 ? `${skippableEpisodes} of ${totalEpisodes} checked episodes (${fillerPct}%) are skippable filler.${uncheckedLabel ? ` ${uncheckedLabel} are aired but unchecked and listed separately.` : ""} The arc table below lists exact ranges labelled canon, recommended or skippable.` : `No verified skippable filler is mapped yet. This guide maps story arcs and landmarks; unverified zero-filler claims are never asserted.` },
            { q: `Can I skip ${arcMap.franchiseName} filler without missing canon?`, a: "Yes — follow the canon and recommended tiers in order. Recommended filler is worth watching for character moments; skippable ranges can be refused without losing plot or reveals." },
          ])) }} />
          <WatchlistButton
            slug={entry.watchOrderSlug ?? entry.slug}
            anilistId={SEO_FRANCHISES.find((f) => f.slug === (entry.watchOrderSlug ?? entry.slug))?.anilistId}
            title={entry.arcMap.franchiseName}
            coverImage={SEO_FRANCHISES.find((f) => f.slug === (entry.watchOrderSlug ?? entry.slug))?.coverImage}
          />
          {arcMap.fillerVerifiedThrough ? (
            <p className="text-xs leading-5 text-chrono-text-dim">
              Filler flags verified through episode{" "}
              {arcMap.fillerVerifiedThrough.toLocaleString()} against
              AnimeFillerList. Episodes after that are still airing and not
              yet filler-checked — they are not counted as canon or filler
              here. Watch-order guides &amp; filler lists only — no video
              streams.
            </p>
          ) : null}

          <div className="grid grid-cols-3 gap-3 pt-2">
            <div className="ticket-card p-4 border border-chrono-border/30">
              <div className="text-xl font-black text-white">
                {hasOngoingRange ? `${totalEpisodes.toLocaleString()}+` : totalEpisodes.toLocaleString()}
              </div>
              <div className="text-xs uppercase tracking-wider text-chrono-text-dim mt-1">
                Checked Episodes
              </div>
            </div>
            {skippableEpisodes > 0 ? (
              <>
                <div className="ticket-card p-4 border border-emerald-500/25">
                  <div className="text-xl font-black text-emerald-400">
                    {(totalEpisodes - skippableEpisodes).toLocaleString()}
                  </div>
                  <div className="text-xs uppercase tracking-wider text-chrono-text-dim mt-1">
                    Core / Recommended
                  </div>
                </div>
                <div className="ticket-card p-4 border border-rose-500/25">
                  <div className="text-xl font-black text-rose-400">
                    {skippableEpisodes} ({fillerPct}%)
                  </div>
                  <div className="text-xs uppercase tracking-wider text-chrono-text-dim mt-1">
                    Skippable Filler
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="ticket-card p-4 border border-emerald-500/25">
                  <div className="text-xl font-black text-emerald-400">
                    {sortedArcs.length}
                  </div>
                  <div className="text-xs uppercase tracking-wider text-chrono-text-dim mt-1">
                    Story Arcs
                  </div>
                </div>
                <div className="ticket-card p-4 border border-chrono-primary/25">
                  <div className="text-sm sm:text-base font-black text-chrono-primary pt-1">
                    Arc Landmarks
                  </div>
                  <div className="text-xs uppercase tracking-wider text-chrono-text-dim mt-1">
                    Saga-Level Map
                  </div>
                </div>
              </>
            )}
          </div>
        </header>

        <section aria-labelledby="arc-table-heading" className="space-y-3">
          <h2 id="arc-table-heading" className="text-lg font-bold text-white">
            Episode-by-Episode Arc Table
          </h2>
          <p className="text-xs leading-5 text-chrono-text-dim">
            How to read this: filler guides usually split episodes into{" "}
            <strong className="text-emerald-300">Manga Canon</strong>,{" "}
            <strong className="text-teal-300">Mixed Canon/Filler</strong>,{" "}
            <strong className="text-sky-300">Anime Canon</strong>, and{" "}
            <strong className="text-rose-300">Filler</strong>. This arc map is
            verified against AnimeFillerList ranges, but it stores arc-level
            importance only — <strong className="text-emerald-300">Canon</strong>{" "}
            (core story arcs, manga-canon and mixed episodes grouped with their
            arc), <strong className="text-sky-300">Recommended</strong> (worth
            watching), <strong className="text-rose-300">Filler / Skip</strong>{" "}
            (skippable). It does not yet split manga-canon vs mixed vs
            anime-canon at the individual-episode level, so treat “Canon” here
            as “watch it,” not as a claim about the source material.
            {scatteredFillerEpisodes > 0
              ? ` For ${arcMap.franchiseName}, filler is scattered single cases rather than arcs: ${scatteredFillerEpisodes} anime-original episodes are flagged individually in the counts above, inside the era blocks below.`
              : ""}
          </p>
          <div className="overflow-x-auto rounded-lg border border-chrono-border/30 bg-chrono-surface/35">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-chrono-border/25 bg-white/[0.03] text-xs uppercase tracking-wider text-chrono-text-dim">
                <tr>
                  <th className="px-4 py-3">#</th>
                  <th className="px-4 py-3">Arc</th>
                  <th className="px-4 py-3">Episodes</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-chrono-border/15">
                {checkedArcs.map((arc) => {
                  const status = arc.importance || "core";
                  const rangeLabel = arc.ranges
                    .map((r) => {
                      if (!Number.isFinite(r.endEpisode)) {
                        return `Eps ${r.startEpisode}–Ongoing`;
                      }
                      return r.startEpisode === r.endEpisode
                        ? `Ep ${r.startEpisode}`
                        : `Eps ${r.startEpisode}–${r.endEpisode}`;
                    })
                    .join(", ");
                  return (
                    <tr key={arc.id} className="hover:bg-white/[0.02]">
                      <td className="px-4 py-3 font-mono text-chrono-text-dim whitespace-nowrap">{arc.order}</td>
                      <td className="px-4 py-3 font-semibold text-white">{arc.name}</td>
                      <td className="px-4 py-3 font-mono text-chrono-text-muted min-w-[115px]">{rangeLabel}</td>
                      <td className="px-4 py-3">
                        {status === "skippable" ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 border border-rose-500/30 px-2.5 py-0.5 text-xs font-bold uppercase text-rose-300">
                            <SkipForward className="w-3 h-3" /> Filler / Skip
                          </span>
                        ) : status === "recommended" ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 border border-sky-500/30 px-2.5 py-0.5 text-xs font-bold uppercase text-sky-300">
                            Recommended
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-0.5 text-xs font-bold uppercase text-emerald-300">
                            <CheckCircle2 className="w-3 h-3" /> Canon
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {uncheckedArcs.length > 0 && (
          <section aria-label="Unchecked episodes" className="space-y-2">
            <h2 className="text-lg font-bold text-white">Aired, unchecked</h2>
            <p className="text-sm leading-6 text-zinc-300">
              Listed separately and excluded from every count above:{" "}
              {uncheckedArcs.map((arc) => `${arc.name} (${arc.ranges.map((r) => `eps ${r.startEpisode.toLocaleString()}–${r.endEpisode.toLocaleString()}`).join(", ")})`).join("; ")}.
              Not canon, not filler — no source has classified them yet.
            </p>
          </section>
        )}

        <div className="ticket-card p-6 border border-chrono-border/30 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-sm text-chrono-text-muted">
            Want movies, OVAs, and custom finish-date pacing for{" "}
            <strong className="text-white">{arcMap.franchiseName}</strong>?
          </div>
          <Link
            href={entry.watchOrderSlug ? `/watch-order/${entry.watchOrderSlug}` : `/?q=${encodeURIComponent(arcMap.franchiseName)}`}
            className="btn-primary inline-flex min-h-[44px] items-center text-sm px-4 shrink-0"
          >
            Open Interactive Watch Order <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        <nav aria-label="Related guides" className="space-y-3">
          <h2 className="text-lg font-bold text-white">Related guides</h2>
          <ul className="flex flex-wrap gap-2">
            {[
              ...(watchOrderLinkForFiller(entry.slug)
                ? [watchOrderLinkForFiller(entry.slug) as { href: string; label: string }]
                : []),
              ...siblingFillerLinks(entry.slug),
              { href: "/filler-list", label: "All filler lists" },
              { href: "/watch-order", label: "All watch order guides" },
              ...relatedFranchiseLinks(entry.watchOrderSlug ?? entry.slug, 4),
            ].map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="inline-flex min-h-[44px] items-center rounded-md border border-chrono-border/40 bg-white/5 px-4 text-sm font-semibold text-chrono-text-muted hover:text-white hover:border-chrono-primary/50 transition-colors"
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
