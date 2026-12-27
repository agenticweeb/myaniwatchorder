import type { Metadata } from "next";
import { ChartTabs } from "@/components/ChartTabs";
import Link from "next/link";
import { buildTimeCost } from "@/lib/charts/filler-shame";
import { ShareBar } from "@/components/ShareBar";
import { PollOfWeek } from "@/components/PollOfWeek";

export const revalidate = 3600;

const title = "Anime Time-Cost Rankings — How Long to Actually Catch Up?";
const description =
  "Shortest filler-skipped path per franchise, in hours: weekend binge, one-month project, or lifestyle choice. Computed from curated arc maps, verified rows labelled.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/charts/time-cost" },
  openGraph: {
    title,
    description,
    images: [{ url: "/api/chart-card?view=time-cost", width: 1600, height: 900, alt: "Anime time-cost ranking card" }],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: ["/api/chart-card?view=time-cost"],
  },
};

export default function TimeCostPage() {
  const allRows = buildTimeCost();
  const rows = allRows.filter((r) => !(r.fillerEps === 0 && !r.verified));
  const unverifiedZero = allRows.filter((r) => r.fillerEps === 0 && !r.verified);
  const weekend = rows.filter((r) => r.shortestHours <= 20);

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6">
      <ChartTabs current={"/charts/time-cost"} />

      <h1 className="mt-8 text-4xl font-black text-white">⏱️ What will it cost your life?</h1>
      <p className="mt-3 text-zinc-300">
        Episode counts lie. Hours do not. This is the shortest honest path to
        &ldquo;caught up&rdquo; for every franchise we map — skippable filler
        already cut, 24 minutes an episode.{" "}
        {weekend.length > 0 ? (
          <>
            Only <strong className="text-white">{weekend.length}</strong> of{" "}
            {rows.length} fit in a weekend. The rest is a commitment you should
            sign with open eyes.
          </>
        ) : (
          <>None of these fit in a weekend. Sign with open eyes.</>
        )}
      </p>
      <p className="mt-2 text-sm text-zinc-400">
        Verdicts: ≤20h weekend binge · ≤50h one-month project · ≤100h a season
        of your life · beyond that, lifestyle choice. No shame — some of us
        chose the lifestyle.
      </p>

      <ol className="mt-10 divide-y divide-white/[0.06]">
        {rows.map((row, idx) => (
          <li key={row.rootAnilistId} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4">
            <span className="w-8 text-lg font-black text-amber-400">{idx + 1}</span>
            {row.coverImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={row.coverImage} alt={`${row.franchiseName} cover`} loading="lazy"
                   className="h-16 w-11 rounded-lg object-cover" />
            ) : null}
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-2">
                <Link
                  href={row.fillerListSlug ? `/filler-list/${row.fillerListSlug}` : "/watch-order"}
                  className="font-bold text-white hover:text-amber-300"
                >
                  {row.franchiseName}
                </Link>
                <span className="rounded-full border border-amber-400/40 bg-amber-400/10 px-2 py-0.5 text-[11px] font-bold text-amber-300">
                  {row.verdict}
                </span>
                {row.verified ? (
                  <span className="rounded-full border border-emerald-400/40 bg-emerald-400/10 px-2 py-0.5 text-[11px] font-bold text-emerald-300">
                    verified through ep {row.verifiedThrough?.toLocaleString()}
                  </span>
                ) : (
                  <span className="rounded-full border border-white/15 px-2 py-0.5 text-[11px] font-bold text-zinc-400">
                    fan-mapped estimate
                  </span>
                )}
              </span>
              <span className="mt-1 block text-xs text-zinc-400">
                {row.shortestEps.toLocaleString()} eps on the short path
                {row.fillerEps > 0
                  ? ` · filler cut saves ${row.hoursSaved.toLocaleString()}h of the ${row.fullHours.toLocaleString()}h full run`
                  : ` · no filler flagged in our map (unverified)`}
              </span>
              <span className="mt-2 block h-2 w-full max-w-md overflow-hidden rounded-full bg-white/10" role="img" aria-label={`${row.shortestHours} hours shortest path`}>
                <span className="block h-full rounded-full bg-amber-400"
                      style={{ width: `${Math.min(100, (row.shortestHours / Math.max(...rows.map((r) => r.shortestHours))) * 100)}%` }} />
              </span>
            </span>
            <span className="text-right">
              <span className="block text-2xl font-black text-amber-400">{row.shortestHours.toLocaleString()}h</span>
              <span className="block text-[11px] text-zinc-500">shortest path</span>
            </span>
          </li>
        ))}
      </ol>


      {unverifiedZero.length > 0 && (
        <section aria-label="Zero filler flagged, not yet verified" className="mt-12">
          <h2 className="text-2xl font-black text-white">Zero filler flagged — not verified yet</h2>
          <p className="mt-1 text-sm text-zinc-400">
            Our maps flag no filler here, but nobody has source-checked that claim,
            so these sit unranked instead of posing as a clean shortest path.
          </p>
          <ul className="mt-4 divide-y divide-white/[0.06]">
            {unverifiedZero.map((row) => (
              <li key={row.rootAnilistId} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4">
                {row.coverImage ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={row.coverImage} alt={`${row.franchiseName} cover`} loading="lazy" className="h-16 w-11 rounded-lg object-cover" />
                ) : null}
                <span className="min-w-0 flex-1">
                  <Link href={row.fillerListSlug ? `/filler-list/${row.fillerListSlug}` : "/watch-order"} className="font-bold text-white hover:text-amber-300">
                    {row.franchiseName}
                  </Link>
                  <span className="mt-1 block text-xs text-zinc-400">
                    {row.totalEps.toLocaleString()} eps mapped · no filler flagged in our map (unverified)
                  </span>
                </span>
                <span className="text-right">
                  <span className="block text-2xl font-black text-zinc-300">{row.fullHours.toLocaleString()}h</span>
                  <span className="block text-[11px] text-zinc-500">full mapped run</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="mt-6 text-sm leading-6 text-zinc-400">
        Airing shows keep growing — totals cover the mapped span only, and
        verified rows stop at the last source-checked episode. Want the
        episode-by-episode cut? Every name links to its filler list. Want the
        shame ranking instead?{" "}
        <Link href="/charts/filler-hall-of-shame" className="font-bold text-amber-300 hover:text-amber-200">
          Filler Hall of Shame →
        </Link>
      </p>

      <div className="mt-10"><PollOfWeek /></div>
      <div className="mt-10">
        <ShareBar title="How long to actually catch up? Anime time-cost rankings, filler already cut" url="https://aniwatchorder.cc/charts/time-cost" pinImage="https://aniwatchorder.cc/api/chart-card?view=time-cost&size=pin" />
      </div>
    </main>
  );
}
