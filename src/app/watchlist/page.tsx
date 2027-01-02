"use client";

import Link from "next/link";
import { useState } from "react";
import { useWatchStore } from "@/lib/store";
import { FILLER_LISTS } from "@/lib/seo/filler-lists";
import {
  WATCHLIST_STATUSES,
  WATCHLIST_STATUS_LABELS,
  visibleWatchlistItems,
  type WatchlistItem,
  type WatchlistStatus,
} from "@/lib/watchlist";

export default function WatchlistPage() {
  const watchlist = useWatchStore((state) => state.watchlist);
  const progressMap = useWatchStore((state) => state.progressMap);
  const setStatus = useWatchStore((state) => state.setWatchlistStatus);
  const removeWatchlist = useWatchStore((state) => state.removeWatchlist);

  const items = visibleWatchlistItems(watchlist);
  const [pace, setPace] = useState(2);

  const remaining = (item: WatchlistItem): string => {
    if (!item.anilistId) return "Open the guide to track episodes left.";
    const progress = progressMap[`fr_${item.anilistId}`];
    if (!progress || !progress.totalEpisodes) {
      return "No episode progress saved yet — open the guide to start tracking.";
    }
    const left = Math.max(0, progress.totalEpisodes - (progress.totalWatched || 0));
    if (left === 0) return "All tracked episodes watched.";
    const hours = Math.round(((left * 24) / 60) * 10) / 10;
    const days = Math.ceil(left / pace);
    const finish = new Date(Date.now() + days * 86400000).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
    return `Resume at episode ${(progress.totalWatched || 0) + 1} · ${left} left · ≈${hours}h · finish ${finish} at ${pace}/day`;
  };

  return (
    <main className="min-h-dvh">
      <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
        <h1 className="page-title font-extrabold text-white sm:">Your Watchlist</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-chrono-text-muted">
          Saved on this device. Sign in and it syncs to your account across
          devices. Watch-order guides &amp; filler lists only — no video streams.
        </p>

        {items.length > 0 && (<label className="mt-4 flex items-center gap-2 text-sm font-semibold text-white">Pace
          <select value={pace} onChange={(e) => setPace(Number(e.target.value))} className="min-h-[44px] rounded-md border border-chrono-border/40 bg-zinc-900 px-3 text-white">
            {[1,2,3,5,10].map((n) => <option key={n} value={n}>{n} episodes/day</option>)}
          </select>
        </label>)}
        {items.length === 0 ? (
          <div className="mt-10 rounded-lg border border-chrono-border/30 bg-chrono-surface/30 p-6 text-left">
            <p className="text-sm font-semibold text-white">Nothing saved yet.</p>
            <p className="mt-1 text-sm leading-6 text-chrono-text-muted">
              Open any watch-order guide or filler list and tap{" "}
              <strong className="text-white">+ Watchlist</strong>.
            </p>
            <Link
              href="/watch-order"
              className="mt-4 inline-flex min-h-[44px] items-center rounded-md border border-chrono-border/40 bg-white/[0.04] px-5 text-sm font-bold text-white hover:bg-white/[0.09]"
            >
              Browse watch orders
            </Link>
          </div>
        ) : (
          WATCHLIST_STATUSES.map((status) => {
            const group = items.filter((item) => item.status === status);
            if (group.length === 0) return null;
            return (
              <section key={status} aria-label={WATCHLIST_STATUS_LABELS[status]} className="mt-10">
                <h2 className="text-lg font-bold text-white">
                  {WATCHLIST_STATUS_LABELS[status]}{" "}
                  <span className="text-sm font-semibold text-chrono-text-dim">
                    ({group.length})
                  </span>
                </h2>
                <ul className="mt-4 space-y-3">
                  {group.map((item) => (
                    <li
                      key={item.slug}
                      className="flex flex-wrap items-center gap-4 rounded-lg border border-chrono-border/30 bg-chrono-surface/30 p-4"
                    >
                      {item.coverImage ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.coverImage}
                          alt=""
                          className="h-16 w-11 shrink-0 rounded-lg object-cover"
                          loading="lazy"
                        />
                      ) : null}
                      <div className="min-w-0 flex-1">
                        <Link
                          href={`/watch-order/${item.slug}`}
                          className="text-base font-bold text-white hover:underline"
                        >
                          {item.title}
                        </Link>
                        <p className="mt-0.5 text-xs leading-5 text-chrono-text-muted">
                          {remaining(item)}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          <Link
                            href={`/watch-order/${item.slug}#catch-up`}
                            className="inline-flex min-h-[44px] items-center rounded-md border border-chrono-border/40 bg-white/[0.04] px-4 text-xs font-bold text-white hover:bg-white/[0.09]"
                          >
                            Catch-Up Bridge
                          </Link>
                          <button type="button" onClick={() => { const text = `${item.title}: ${remaining(item)} — aniwatchorder.cc/watch-order/${item.slug}`; if (navigator.share) navigator.share({ text }).catch(() => {}); else navigator.clipboard?.writeText(text); }} className="inline-flex min-h-[44px] items-center rounded-md border border-chrono-border/40 bg-white/[0.04] px-4 text-xs font-bold text-white">Share resume card</button>
                          {FILLER_LISTS.filter(
                            (f) => (f.watchOrderSlug ?? f.slug) === item.slug
                          ).map((f) => (
                            <Link
                              key={f.slug}
                              href={`/filler-list/${f.slug}`}
                              className="inline-flex min-h-[44px] items-center rounded-md px-3 text-xs font-semibold text-chrono-text-muted hover:text-white"
                            >
                              Filler list
                            </Link>
                          ))}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <label className="sr-only" htmlFor={`wl-${item.slug}`}>
                          Status for {item.title}
                        </label>
                        <select
                          id={`wl-${item.slug}`}
                          value={item.status}
                          onChange={(event) =>
                            setStatus(item.slug, event.target.value as WatchlistStatus)
                          }
                          className="min-h-[44px] rounded-full border border-chrono-border/40 bg-zinc-900 px-3 text-sm font-semibold text-white"
                        >
                          {WATCHLIST_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {WATCHLIST_STATUS_LABELS[s]}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => removeWatchlist(item.slug)}
                          className="inline-flex min-h-[44px] items-center rounded-md px-3 text-sm font-semibold text-chrono-text-muted hover:text-white"
                        >
                          Remove
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })
        )}
      </div>
    </main>
  );
}
