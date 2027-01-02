"use client";
import { useEffect, useState } from "react";
import { airingHeading, formatCountdown, visibleAiring, type AiringEntryLike } from "@/lib/airing";
import { CoverImage } from "@/components/CoverImage";

export interface AiringRailEntry extends AiringEntryLike {
  coverImage?: string;
}

/** Ticking version of the pre-PR45 "Dropping next" rail: same dark
 *  cards, but countdowns update every 30s and aired episodes drop off
 *  (backfilled from the extra entries the server fetched) without a
 *  page reload. Initial render matches SSR; first tick on mount. */
export function AiringRail({ entries, initialNowSec }: { entries: AiringRailEntry[]; initialNowSec: number }) {
  const [nowSec, setNowSec] = useState(initialNowSec);
  useEffect(() => {
    const tick = () => setNowSec(Math.floor(Date.now() / 1000));
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, []);
  const visible = visibleAiring(entries, nowSec, 8);
  const heading = airingHeading(visible);
  return (
    <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-14 border-t border-white/10" aria-label="Airing soon">
      <h2 className="border-l-8 border-[#f472b6] pl-3 text-2xl text-white">
        {heading === "Premiering soon" ? "Premiering soon" : "Dropping next"}
      </h2>
      <p className="mt-1 text-sm text-zinc-400">Next episodes on the clock, from our daily AniList snapshot. Miss one and the group chat spoils it.</p>
      {visible.length > 0 ? (
        <ol className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {visible.map((entry) => (
            <li key={entry.anilistId} className="card-surface">
              <CoverImage src={entry.coverImage} title={entry.title} className="aspect-[16/10] w-full" />
              <div className="p-3">
                <p className="text-xs font-black text-zinc-300">
                  Ep {entry.episode} · in <span className="tabular-nums">{formatCountdown(entry.airingAt, nowSec)}</span>
                </p>
                <p className="mt-0.5 line-clamp-2 text-sm font-bold leading-snug text-white">{entry.title}</p>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-5 rounded-lg border border-white/15 bg-white/[0.03] px-4 py-3 text-sm text-zinc-200">
          Collecting airing times — the next daily snapshot carries episode
          countdowns, and this rail fills itself. No fake timers meanwhile.
        </p>
      )}
    </section>
  );
}
