"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { airingHeading, formatCountdown, visibleAiring, type AiringEntryLike } from "@/lib/airing";

/** Live rail: ticks every 30s so countdowns update and aired episodes
 *  drop off (backfilled from the extra entries the server fetched)
 *  without a page reload. Initial render matches SSR; first tick on mount. */
export function AiringRail({ entries, initialNowSec }: { entries: AiringEntryLike[]; initialNowSec: number }) {
  const [nowSec, setNowSec] = useState(initialNowSec);
  useEffect(() => {
    const tick = () => setNowSec(Math.floor(Date.now() / 1000));
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, []);
  const visible = visibleAiring(entries, nowSec, 6);
  const heading = airingHeading(visible);
  return (
    <section aria-label={heading} className="w-full border-t border-[#E4DCCB]">
      <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="font-headline text-3xl font-bold">{heading}</h2>
          <Link href="/discover" className="inline-flex min-h-[44px] items-center font-semibold text-[#2456C8] underline decoration-[#D92B1F] decoration-[3px] underline-offset-4">More on Discover</Link>
        </div>
        {visible.length > 0 ? (
          <ol className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((entry) => (
              <li key={entry.anilistId} className="border-2 border-[#1A1714] bg-white p-4 shadow-[4px_4px_0_#1A1714]">
                <p className="text-sm font-bold text-[#D92B1F]">
                  Ep {entry.episode} · in <span className="tabular-nums">{formatCountdown(entry.airingAt, nowSec)}</span>
                </p>
                <p className="mt-1 font-bold leading-snug">{entry.title}</p>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-5 border-2 border-[#1A1714] bg-white p-4">Collecting airing times — the next daily snapshot fills this in. No fake timers meanwhile.</p>
        )}
      </div>
    </section>
  );
}
