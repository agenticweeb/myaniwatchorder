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
  note?: string;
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
    <li className="card-surface relative">
      {onList ? (
        <span className="absolute left-2 top-2 z-10 rounded-full bg-emerald-400 px-2 py-0.5 text-xs font-black text-black">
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
        <p className="mt-0.5 text-xs font-bold text-zinc-500">{entry.note ?? (entry.guideSlug ? "Watch order →" : "AniList ↗")}</p>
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
export function DiscoverLane({ heading, blurb, href, entries, variant = "large", accent }: {
  heading: string; blurb: string; href?: string; entries: DiscoverEntry[];
  accent?: { chip: string; heading: string; border: string };
  /** large = hero lanes (6 cards); compact = mood/shelf rows (4 cards) */
  variant?: "large" | "compact";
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
    <section className={`${variant === "compact" ? "mt-9" : "mt-14"} border-l-8 pl-4 sm:pl-5 ${accent?.border ?? "border-white/20"}`}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span aria-hidden className={`mono-stamp ${accent?.chip ?? "border-white bg-white text-black"}`}>LANE</span>
          <h2 className={`mt-2 ${variant === "compact" ? "section-title text-[1.65rem]" : "section-title"} ${accent?.heading ?? "text-white"}`}>{heading}</h2>
          <p className="mt-1 text-sm text-zinc-400">{blurb}</p>
          <p aria-live="polite" className="mt-1 text-xs font-bold text-zinc-400">{shuffleRoast(shuffles)}</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={shuffle}
            className="min-h-[44px] rounded-full border border-white/20 px-4 text-sm font-black text-zinc-200 hover:bg-white/5">
            Shuffle lane{shuffles > 0 ? ` (${shuffles})` : ""}
          </button>
          {href ? <Link href={href} className="inline-flex min-h-[44px] items-center px-2 text-sm font-bold text-white underline underline-offset-4">More →</Link> : null}
        </div>
      </div>
      <ol className={variant === "compact" ? "mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4" : "mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6"}>
        {order.slice(0, variant === "compact" ? 4 : 6).map((e) => (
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
      <section aria-label="Mood Roulette" className="mt-10 overflow-hidden rounded-lg border border-rose-400/40 bg-white/[0.03] p-6 shadow-[6px_6px_0_#000] sm:p-8">
        <p className="text-xs font-black uppercase tracking-[0.25em] text-zinc-400">Mood Roulette</p>
        <h2 className="mt-2 text-3xl leading-tight text-white sm:text-4xl">One pull. One show. No scrolling.</h2>
        <p className="mt-1 text-sm text-zinc-300">The machine is loaded with tonight&apos;s pool. Your pick is in there — pull to reveal it.</p>
        <button type="button" onClick={pull}
          className="mt-4 min-h-[44px] rounded-full bg-red-400 px-5 text-sm font-black text-black hover:bg-red-300">
          Pull my pick
        </button>
      </section>
    );
  }

  const onList = watchlistKeys.has(pick.guideSlug ?? pick.slug) || watchlistKeys.has(String(pick.anilistId));
  const href = pick.guideSlug ? `/watch-order/${pick.guideSlug}` : `https://anilist.co/anime/${pick.anilistId}`;
  return (
    <section aria-label="Mood Roulette" className="mt-10 overflow-hidden rounded-lg border border-rose-400/40 bg-white/[0.03] shadow-[6px_6px_0_#000]">
      <div className="grid sm:grid-cols-[240px_1fr]">
        {pick.coverImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img loading="lazy" decoding="async" src={pick.coverImage} alt={`${pick.title} cover`} className="aspect-[3/4] w-full object-cover sm:aspect-auto sm:h-full" />
        ) : (
          <div aria-hidden className="flex min-h-40 items-center justify-center bg-[#141318] text-5xl font-black text-zinc-500">{pick.title.slice(0, 1)}</div>
        )}
        <div className="p-6 sm:p-8">
          <p className="text-xs font-black uppercase tracking-[0.25em] text-zinc-400">Mood Roulette</p>
          <h2 className="mt-2 text-3xl leading-tight text-white sm:text-4xl">{pick.title}</h2>
          <p className="mt-1 text-sm font-bold text-zinc-300">
            {pick.score ?? "—"}% · {pick.genres.slice(0, 3).join(" / ")}
            {onList ? " · ✓ already on your list" : ""}
          </p>
          {rerolls > 0 ? <p aria-live="polite" className="mt-2 text-sm text-zinc-300">{rerollRoast(rerolls)}</p> : null}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button type="button" onClick={pull}
              className="min-h-[44px] rounded-full bg-red-400 px-5 text-sm font-black text-black hover:bg-red-300">
              {rerolls === 0 ? "Reroll" : `Reroll (${rerolls})`}
            </button>
            <a href={href} {...(!pick.guideSlug ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              className="inline-flex min-h-[44px] items-center rounded-md border border-white/25 px-5 text-sm font-black text-white hover:border-white/50">
              {pick.guideSlug ? "Watch order →" : "AniList ↗"}
            </a>
            <WatchlistButton slug={pick.guideSlug ?? pick.slug} anilistId={pick.anilistId} title={pick.title} coverImage={pick.coverImage ?? undefined} />
          </div>
        </div>
      </div>
    </section>
  );
}

/** Mood lanes as tabs: one lane visible, rest one tap away.
 *  Kills the 5-lane scroll wall; SSR renders first lane. */
export function MoodTabs({ lanes }: { lanes: { label: string; emoji: string; blurb: string; entries: DiscoverEntry[]; accent?: { chip: string; heading: string; border: string } }[] }) {
  const [active, setActive] = useState(0);
  if (lanes.length === 0) return null;
  const lane = lanes[Math.min(active, lanes.length - 1)];
  return (
    <section aria-label="Mood lanes" className="mt-14">
      <h2 className="section-title">Pick a mood</h2>
      <p className="mt-1 text-sm text-zinc-400">One lane at a time. No scroll wall.</p>
      <div role="tablist" aria-label="Moods" className="mt-4 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {lanes.map((m, i) => (
          <button key={m.label} role="tab" aria-selected={i === active} type="button" onClick={() => setActive(i)}
            className={`min-h-[44px] shrink-0 rounded-full border px-4 text-sm font-bold ${i === active ? (m.accent?.chip ?? "border-white bg-white text-black") : "border-white/15 text-zinc-200 hover:border-white/40"}`}>
            <span aria-hidden className="mono-stamp mr-2">{String(i + 1).padStart(2, "0")}</span>{m.label}
          </button>
        ))}
      </div>
      <DiscoverLane key={lane.label} heading={lane.label} blurb={lane.blurb} entries={lane.entries} accent={lane.accent} />
    </section>
  );
}
