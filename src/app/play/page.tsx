import type { Metadata } from "next";
import Link from "next/link";
import { GuessFillerGame } from "@/components/GuessFillerGame";
import { FillerRoulette } from "@/components/FillerRoulette";
import { PollOfWeek } from "@/components/PollOfWeek";
import { ShareBar } from "@/components/ShareBar";
import { dailyChallenge, toPublicChallenge } from "@/lib/guess-game";
import { dailyCursedArc, dateKey, roulettePool } from "@/lib/roulette";

export const revalidate = 300;
const title = "Play — Guess the Filler % Daily Game + Filler Roulette";
const description =
  "One seeded challenge a day: guess a franchise's filler percentage or a filler arc's episode count in 5 tries, then spin Filler Roulette and endure or skip. Real arc-map numbers, streak on your device.";
export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/play" },
  openGraph: { title, description, images: [{ url: "/api/chart-card?view=play", width: 1600, height: 900, alt: "Guess the Filler daily game card" }] },
  twitter: { card: "summary_large_image", title, description, images: ["/api/chart-card?view=play"] },
};

/** Daily games hub. Challenge + cursed arc are seeded by UTC date on
 *  the server, so everyone plays the same board and it rolls itself. */
export default function PlayPage() {
  const now = new Date();
  const challenge = toPublicChallenge(dailyChallenge(now));
  const pool = roulettePool();
  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6">
      <p className="text-xs font-black uppercase tracking-[0.25em] text-amber-400">Play</p>
      <h1 className="page-title mt-1 font-black text-white">Guess the filler. Spin the curse.</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-400">
        Two daily games built on our real arc maps — the same numbers behind the{" "}
        <Link href="/charts/filler-hall-of-shame" className="font-bold text-amber-300 hover:text-amber-200">
          Filler Hall of Shame
        </Link>
. Today&apos;s answer is seeded by date and judged on the server, so
        your whole group chat plays the same board. Streaks and counters stay on
        your device; we never fake a global tally.
      </p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/api/chart-card?view=filler-shame"
        alt="Filler Hall of Shame chart card — franchises ranked by filler percentage"
        loading="lazy"
        className="mt-6 w-full rounded-2xl border border-white/10"
      />
      <div className="mt-8">
        <GuessFillerGame challenge={challenge} day={dateKey(now)} />
      </div>
      <div className="mt-8">
        <FillerRoulette pool={pool} daily={dailyCursedArc(now)} />
      </div>
      <div className="mt-8"><PollOfWeek /></div>
      <nav aria-label="More to play and argue about" className="mt-10 flex flex-wrap gap-2">
        {[
          { href: "/charts/filler-hall-of-shame", label: "🏆 Filler Hall of Shame" },
          { href: "/discover", label: "🎲 Discover by mood" },
          { href: "/charts/time-cost", label: "⏱️ Time-cost rankings" },
          { href: "/filler-list", label: "🗑️ All filler lists" },
        ].map((l) => (
          <Link key={l.href} href={l.href}
            className="inline-flex min-h-[44px] items-center rounded-full border border-white/15 px-4 text-sm font-bold text-zinc-200 hover:border-amber-400/60 hover:text-amber-300">
            {l.label}
          </Link>
        ))}
      </nav>
      <div className="mt-10">
        <ShareBar title="Guess the Filler % — today's daily game. Can you beat 5 guesses?" url="https://aniwatchorder.cc/play" pinImage="https://aniwatchorder.cc/api/chart-card?view=play&size=pin" />
      </div>
    </main>
  );
}
