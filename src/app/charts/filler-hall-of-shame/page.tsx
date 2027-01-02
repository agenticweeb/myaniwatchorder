import { chartYears } from "@/lib/dynamic-date";
import type { Metadata } from "next";
import { ChartTabs } from "@/components/ChartTabs";
import Link from "next/link";
import {
  buildArcShame,
  buildFillerShameTable,
  buildWorthWatchingFiller,
  fillerShameSlug,
  type FillerShameRow,
} from "@/lib/charts/filler-shame";
import { ShareBar } from "@/components/ShareBar";
import { PollOfWeek } from "@/components/PollOfWeek";
import { FillerRoulette } from "@/components/FillerRoulette";
import { dailyCursedArc, roulettePool } from "@/lib/roulette";

export const revalidate = 3600;

const title = "Filler Hall of Shame — Which Anime Wastes the Most of Your Life?";
const description =
  "Filler percentage ranked across every mapped franchise: Detective Conan, Bleach, Naruto, Shippuden, One Piece and more. Episodes, hours saved by skipping, and which numbers are source-verified.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/charts/filler-hall-of-shame" },
  openGraph: {
    title,
    description,
    images: [{ url: "/api/chart-card?view=filler-shame", width: 1600, height: 900, alt: "Filler Hall of Shame ranking card" }],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: ["/api/chart-card?view=filler-shame"],
  },
};

function rowHref(row: FillerShameRow): string {
  return row.fillerListSlug
    ? `/filler-list/${row.fillerListSlug}`
    : "/watch-order";
}

function VerifiedLabel({ row }: { row: FillerShameRow }) {
  return row.verified ? (
    <span className="rounded-full border border-emerald-400/40 bg-emerald-400/10 px-2 py-0.5 text-xs font-bold text-emerald-300">
      verified through ep {row.verifiedThrough?.toLocaleString()}
    </span>
  ) : (
    <span className="rounded-full border border-white/15 px-2 py-0.5 text-xs font-bold text-zinc-400">
      fan-mapped, not source-checked
    </span>
  );
}

function FillerBar({ pct }: { pct: number }) {
  return (
    <span
      className="mt-2 block h-2 w-full max-w-md overflow-hidden rounded-full bg-white/10"
      role="img"
      aria-label={`${pct}% filler`}
    >
      <span
        className="block h-full rounded-full bg-red-400"
        style={{ width: `${Math.min(100, pct)}%` }}
      />
    </span>
  );
}

export default function FillerHallOfShamePage() {
  const { ranked, zeroFillerUnverified } = buildFillerShameTable();
  const arcShame = buildArcShame();
  const worthWatching = buildWorthWatchingFiller();
  const podium = ranked.slice(0, 3);
  const totalHours = Math.floor(ranked.reduce((sum, r) => sum + r.hoursSaved, 0) * 10) / 10;

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6">
      <ChartTabs current={"/charts/filler-hall-of-shame"} />

      <h1 className="page-title mt-8 text-white">Filler Hall of Shame</h1>
      <p className="mt-3 text-zinc-300">
        Some shows pad. Some shows commit crimes. We ran the filler math on
        every curated arc map we ship: skip the filler across all{" "}
        {ranked.length} ranked franchises and you get back{" "}
        <strong className="text-white">{totalHours.toLocaleString()} hours</strong>{" "}
        of your life. That is not a rounding error, that is a second job.
      </p>
      <p className="mt-2 text-sm text-zinc-400">
        Ranked by filler percentage, not raw count — a short show that is half
        padding shames harder than a 1,000-episode giant with a few detours.
        Disagree with the crown? The numbers are right here. Fight us.
      </p>

      {/* Podium covers come from franchises.ts AniList CDN URLs only. */}
      <section aria-label="Top 3 filler percentages" className="mt-10 grid grid-cols-3 items-end gap-3 sm:gap-5">
        {[podium[1], podium[0], podium[2]].filter(Boolean).map((row, i) => (
          <div
            key={row.rootAnilistId}
            className={`rounded-lg border border-white/10 bg-[#141318] px-3 py-5 text-center ${
              i === 1 ? "ring-2 ring-red-400" : ""
            }`}
          >
            {row.coverImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={row.coverImage} alt={`${row.franchiseName} cover`} loading="lazy"
                   className="mx-auto aspect-[3/4] w-full max-w-[150px] rounded-lg object-cover" />
            ) : null}
            <p className="mt-2 text-2xl">{["🥈", "🥇", "🥉"][i]}</p>
            <p className={`mt-2 font-black text-red-400 ${i === 1 ? "text-5xl sm:text-6xl" : "text-4xl sm:text-5xl"}`}>
              {row.fillerPct}%
            </p>
            <p className="mt-1 text-sm font-black text-white sm:text-base">
              <Link href={rowHref(row)} className="hover:text-zinc-100">
                {row.franchiseName}
              </Link>
            </p>
            <p className="mt-1 text-xs text-zinc-400">
              {row.fillerEps.toLocaleString()} of {row.totalEps.toLocaleString()} eps
              <br />
              skip = {row.hoursSaved.toLocaleString()}h back
            </p>
            <p className="mt-2">
              <VerifiedLabel row={row} />
            </p>
          </div>
        ))}
      </section>

      <section aria-label="Full ranking" className="mt-12">
        <h2 className="text-2xl text-white">The full ranking</h2>
        <ol className="mt-4 divide-y divide-white/[0.06]">
          {ranked.map((row, idx) => (
            <li key={row.rootAnilistId} className="flex flex-wrap items-start gap-x-4 gap-y-2 py-4">
              <span className="w-8 text-lg font-black text-red-400">{idx + 1}</span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <Link href={rowHref(row)} className="font-bold text-white hover:text-zinc-100">
                    {row.franchiseName}
                  </Link>
                  <VerifiedLabel row={row} />
                </span>
                <span className="mt-1 block text-xs text-zinc-400">
                  {row.fillerEps.toLocaleString()} filler of{" "}
                  {row.totalEps.toLocaleString()} episodes
                  {row.recommendedEps > 0
                    ? ` · +${row.recommendedEps} filler eps we still tell you to watch`
                    : ""}
                  {" · "}skipping saves {row.hoursSaved.toLocaleString()} hours
                </span>
                <FillerBar pct={row.fillerPct} />
                <a href={`/api/chart-card?view=filler-shame&slug=${fillerShameSlug(row)}`} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-xs font-bold text-zinc-500 hover:text-zinc-100">
                  Share card ↗
                </a>
              </span>
              <span className="text-2xl font-black text-red-400">{row.fillerPct}%</span>
            </li>
          ))}
        </ol>
      </section>

      <p className="mt-6 rounded-lg border border-white/15 bg-white/[0.04] px-4 py-3 text-sm text-zinc-200">
        One Piece footnote, because someone always asks: of its 1,168 checked
        episodes, 94 are filler (8.0%), but 11 of them are G-8 — the one filler
        arc the fandom tells newcomers to keep. So the table counts 83
        skippable (7.1%) against 1,085 core and recommended, and lists G-8
        separately instead of inflating the shame number. Episodes
        1,169–1,180 have aired but are unchecked, so they sit outside every
        count here.
      </p>

      <section aria-label="Longest filler blocks" className="mt-12">
        <h2 className="text-2xl text-white">The longest filler blocks</h2>
        <p className="mt-1 text-sm text-zinc-400">
          Percentages shame a franchise. Blocks shame your calendar. These are
          the longest mapped skippable filler blocks in our arc maps — some
          maps lump several filler arcs into one block, and Conan&apos;s filler
          is scattered single episodes, so it has no block here. Its crown is
          safe anyway.
        </p>
        <ol className="mt-4 divide-y divide-white/[0.06]">
          {arcShame.map((arc, idx) => (
            <li key={`${arc.franchiseName}-${arc.arcName}`} className="flex flex-wrap items-start gap-x-4 gap-y-1 py-3">
              <span className="w-8 text-lg font-black text-red-400">{idx + 1}</span>
              <span className="min-w-0 flex-1">
                <span className="font-bold text-white">{arc.arcName}</span>
                <span className="mt-0.5 block text-xs text-zinc-400">
                  {arc.franchiseName} · {arc.pctOfSeries}% of the mapped series ·{" "}
                  {arc.verified ? "source-verified map" : "fan-mapped estimate"}
                </span>
              </span>
              <span className="text-right">
                <span className="block text-xl font-black text-red-400">{arc.eps} eps</span>
                <span className="block text-xs text-zinc-500">{arc.hours}h of your life</span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section aria-label="Filler worth watching" className="mt-12">
        <h2 className="text-2xl text-white">Filler actually worth watching</h2>
        <p className="mt-1 text-sm text-zinc-400">
          The exception tier. Our maps mark exactly{" "}
          {worthWatching.length === 1 ? "one filler arc" : `${worthWatching.length} filler arcs`}{" "}
          as &ldquo;watch it anyway&rdquo; — we will not pad this list to look
          generous. Earn your way in or stay skipped.
        </p>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {worthWatching.map((arc) => (
            <li key={`${arc.franchiseName}-${arc.arcName}`} className="rounded-lg border border-emerald-400/30 bg-emerald-400/[0.06] p-4">
              <p className="font-black text-white">{arc.arcName}</p>
              <p className="mt-1 text-sm text-zinc-300">
                {arc.franchiseName} · {arc.eps} eps · {arc.hours}h well spent
              </p>
              <p className="mt-1 text-xs text-zinc-400">
                Filler by birth, canon by reputation. Newcomers get told to
                keep it, veterans rewatch it. That almost never happens.
              </p>
            </li>
          ))}
        </ul>
      </section>

      {zeroFillerUnverified.length > 0 ? (
        <section aria-label="Zero filler, unverified" className="mt-12">
          <h2 className="text-2xl text-white">
            Zero filler in our map — not source-verified
          </h2>
          <p className="mt-1 text-sm text-zinc-400">
            These maps flag no skippable episodes, but nobody has checked them
            episode-by-episode against a filler source yet. Ranking them at 0%
            would be a claim we cannot back, so they sit here instead of
            winning a crown they did not earn.
          </p>
          <ul className="mt-4 divide-y divide-white/[0.06]">
            {zeroFillerUnverified.map((row) => (
              <li key={row.rootAnilistId} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                <Link href={rowHref(row)} className="font-bold text-white hover:text-zinc-100">
                  {row.franchiseName}
                </Link>
                <span className="text-xs text-zinc-400">
                  {row.totalEps.toLocaleString()} episodes mapped · filler unverified
                </span>
                <VerifiedLabel row={row} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-label="How we count" className="mt-12">
        <h2 className="text-2xl text-white">How we count</h2>
        <div className="mt-3 space-y-3 text-sm leading-6 text-zinc-300">
          <p>
            Filler episodes are the union of skippable arc ranges plus any
            episode-level filler ranges in the franchise&apos;s curated arc
            map, overlaps deduped. Recommended filler (watch it anyway) never
            counts toward the shame percentage. Hours saved assume 24 minutes
            per episode, floored to one decimal — we round down, not up.
          </p>
          <p>
            &quot;Verified through ep N&quot; means that map&apos;s filler was
            checked episode-by-episode against AnimeFillerList; episodes past
            N are still airing and excluded from both sides of the fraction.
            &quot;Fan-mapped&quot; rows come from our arc guides and have not
            had that source check yet, so treat their percentages as strong
            estimates, not gospel.
          </p>
          <p>
            Want the episode-by-episode list behind any row? Every name links
            to its filler list. Then come back and tell us which ranking is
            wrong — with receipts.
          </p>
        </div>
      </section>

      <div className="mt-12"><FillerRoulette pool={roulettePool()} daily={dailyCursedArc()} /></div>
      <div className="mt-12"><PollOfWeek /></div>
      <div className="mt-12"><ShareBar title="Filler Hall of Shame — Conan is 47.7% filler. Who wastes your life most?" url="https://aniwatchorder.cc/charts/filler-hall-of-shame" pinImage="https://aniwatchorder.cc/api/chart-card?view=filler-shame&size=pin" /></div>
      <nav aria-label="More charts" className="mt-12 flex flex-wrap gap-2">
        {chartYears().map((y) => (
          <Link key={y} href={`/charts/${y}`} className="inline-flex min-h-[44px] items-center rounded-md border border-white/15 px-4 text-sm font-bold text-zinc-200 hover:border-white/15 hover:text-zinc-100">
            Best Anime of {y}
          </Link>
        ))}
        <Link href="/filler-list" className="inline-flex min-h-[44px] items-center rounded-md border border-white/15 px-4 text-sm font-bold text-zinc-200 hover:border-white/15 hover:text-zinc-100">
          All filler lists
        </Link>
      </nav>
    </main>
  );
}
