"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { WatchlistButton } from "@/components/WatchlistButton";
import { useWatchStore } from "@/lib/store";
import { rerollRoast, shuffleDeprioritizing, shuffleRoast } from "@/lib/discover-rotation";

export interface DiscoverEntry {
  anilistId: number;
  slug: string;
  title: string;
  coverImage: string | null;
  score: number | null;
  genres: string[];
  guideSlug: string | null;
}

function useWatchlistKeys(): Set<string> {
  const watchlist = useWatchStore((s) => s.watchlist);
  return useMemo(() => {
    const keys = new Set<string>();
    for (const [slug, item] of Object.entries(watchlist)) {
      if (item.deleted) continue;
      keys.add(slug);
      if (item.anilistId) keys.add(String(item.anilistId));
    }
    return keys;
  }, [watchlist]);
}

function Card({ entry, onList }: { entry: DiscoverEntry; onList: boolean }) {
  const href = entry.guideSlug ? `/watch-order/${entry.guideSlug}` : `https://anilist.co/anime/${entry.anilistId}`;
  const external = !entry.guideSlug;
  return (
    <li className="relative overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">
      {onList ? (
        <span className="absolute left-2 top-2 z-10 rounded-full bg-emerald-400 px-2 py-0.5 text-[11px] font-black text-black">
          ✓ on your list
        </span>
      ) : null}
      <a href={href} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})} className="block">
        {entry.coverImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={entry.coverImage} alt={`${entry.title} cover`} loading="lazy" className="aspect-[3/4] w-full object-cover" />
        ) : (
          <div aria-hidden className="flex aspect-[3/4] items-center justify-center bg-[#141318] text-3xl font-black text-zinc-500">{entry.title.slice(0, 1)}</div>
        )}
      </a>
      <div className="p-3">
        <p className="text-xs font-black text-zinc-300">{entry.score ?? "—"}% · {entry.genres.slice(0, 2).join(" / ")}</p>
        <a href={href} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          className="mt-0.5 line-clamp-2 block text-sm font-bold leading-snug text-white hover:text-white">{entry.title}</a>
        <p className="mt-0.5 text-[11px] font-bold text-zinc-500">{entry.guideSlug ? "Watch order →" : "AniList ↗"}</p>
        <div className="mt-2">
          <WatchlistButton slug={entry.guideSlug ?? entry.slug} anilistId={entry.anilistId} title={entry.title} coverImage={entry.coverImage ?? undefined} />
        </div>
      </div>
    </li>
  );
}

/**
 * One Discover lane. SSR renders the daily-seeded base order
 * (crawlable); the shuffle button re-deals client-side, sinking
 * watchlisted titles to the back, with escalating roast copy.
 */
export function DiscoverLane({ heading, blurb, href, entries }: {
  heading: string; blurb: string; href?: string; entries: DiscoverEntry[];
}) {
  const watchlistKeys = useWatchlistKeys();
  const [order, setOrder] = useState<DiscoverEntry[]>(entries);
  const [shuffles, setShuffles] = useState(0);
  if (entries.length === 0) return null;

  function shuffle() {
    const next = shuffles + 1;
    setShuffles(next);
    setOrder(shuffleDeprioritizing(entries, watchlistKeys, `lane:${heading}:${next}:${Date.now()}`));
  }

  return (
    <section className="mt-12">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-black text-white">{heading}</h2>
          <p className="mt-1 text-sm text-zinc-400">{blurb}</p>
          <p aria-live="polite" className="mt-1 text-xs font-bold text-zinc-400">{shuffleRoast(shuffles)}</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={shuffle}
            className="min-h-[44px] rounded-full border border-white/20 px-4 text-sm font-black text-zinc-200 hover:bg-white/5">
            🔀 Shuffle lane{shuffles > 0 ? ` (${shuffles})` : ""}
          </button>
          {href ? <Link href={href} className="inline-flex min-h-[44px] items-center px-2 text-sm font-bold text-white underline underline-offset-4">More →</Link> : null}
        </div>
      </div>
      <ol className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {order.slice(0, 6).map((e) => (
          <Card key={e.anilistId} entry={e} onList={watchlistKeys.has(e.guideSlug ?? e.slug) || watchlistKeys.has(String(e.anilistId))} />
        ))}
      </ol>
    </section>
  );
}

/** Mood Roulette hero: one pull from the snapshot pool, reroll at
 *  your own dignity's expense. Watchlisted picks get badged. */
export function MoodRoulette({ pool }: { pool: DiscoverEntry[] }) {
  const watchlistKeys = useWatchlistKeys();
  const [pick, setPick] = useState<DiscoverEntry | null>(null);
  const [rerolls, setRerolls] = useState(0);
  if (pool.length === 0) return null;

  function pull() {
    const fresh = pool.filter((e) => e.anilistId !== pick?.anilistId);
    const notOwned = fresh.filter((e) => !watchlistKeys.has(e.guideSlug ?? e.slug) && !watchlistKeys.has(String(e.anilistId)));
    const source = notOwned.length > 0 ? notOwned : fresh;
    setPick(source[Math.floor(Math.random() * source.length)] ?? pick);
    if (pick) setRerolls((n) => n + 1);
  }

  if (!pick) {
    return (
      <section aria-label="Mood Roulette" className="mt-8 overflow-hidden rounded-2xl border border-amber-400/40 bg-amber-400/[0.06] p-5">
        <p className="text-xs font-black uppercase tracking-[0.25em] text-zinc-400">🎲 Mood Roulette</p>
        <h2 className="mt-2 text-2xl font-black leading-snug text-white">One pull. One show. No scrolling.</h2>
        <p className="mt-1 text-sm text-zinc-300">The machine is loaded with tonight&apos;s pool. Your pick is in there — pull to reveal it.</p>
        <button type="button" onClick={pull}
          className="mt-4 min-h-[44px] rounded-full bg-amber-400 px-5 text-sm font-black text-black hover:bg-amber-300">
          🎲 Pull my pick
        </button>
      </section>
    );
  }

  const onList = watchlistKeys.has(pick.guideSlug ?? pick.slug) || watchlistKeys.has(String(pick.anilistId));
  const href = pick.guideSlug ? `/watch-order/${pick.guideSlug}` : `https://anilist.co/anime/${pick.anilistId}`;
  return (
    <section aria-label="Mood Roulette" className="mt-8 overflow-hidden rounded-2xl border border-amber-400/40 bg-amber-400/[0.06]">
      <div className="grid sm:grid-cols-[180px_1fr]">
        {pick.coverImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={pick.coverImage} alt={`${pick.title} cover`} className="aspect-[3/4] w-full object-cover sm:aspect-auto sm:h-full" />
        ) : (
          <div aria-hidden className="flex min-h-40 items-center justify-center bg-[#141318] text-5xl font-black text-zinc-500">{pick.title.slice(0, 1)}</div>
        )}
        <div className="p-5">
          <p className="text-xs font-black uppercase tracking-[0.25em] text-zinc-400">🎲 Mood Roulette</p>
          <h2 className="mt-2 text-2xl font-black leading-snug text-white">{pick.title}</h2>
          <p className="mt-1 text-sm font-bold text-zinc-300">
            {pick.score ?? "—"}% · {pick.genres.slice(0, 3).join(" / ")}
            {onList ? " · ✓ already on your list" : ""}
          </p>
          {rerolls > 0 ? <p aria-live="polite" className="mt-2 text-sm text-zinc-300">{rerollRoast(rerolls)}</p> : null}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button type="button" onClick={pull}
              className="min-h-[44px] rounded-full bg-amber-400 px-5 text-sm font-black text-black hover:bg-amber-300">
              🎲 {rerolls === 0 ? "Reroll" : `Reroll (${rerolls})`}
            </button>
            <a href={href} {...(!pick.guideSlug ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              className="inline-flex min-h-[44px] items-center rounded-full border border-white/25 px-5 text-sm font-black text-white hover:border-white/50">
              {pick.guideSlug ? "Watch order →" : "AniList ↗"}
            </a>
            <WatchlistButton slug={pick.guideSlug ?? pick.slug} anilistId={pick.anilistId} title={pick.title} coverImage={pick.coverImage ?? undefined} />
          </div>
        </div>
      </div>
    </section>
  );
}
