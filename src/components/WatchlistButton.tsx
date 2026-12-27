"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bookmark, BookmarkCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useWatchStore } from "@/lib/store";
import {
  WATCHLIST_STATUSES,
  WATCHLIST_STATUS_LABELS,
  type WatchlistStatus,
} from "@/lib/watchlist";

export function WatchlistButton({
  slug,
  anilistId,
  title,
  coverImage,
}: {
  slug: string;
  anilistId?: number;
  title: string;
  coverImage?: string;
}) {
  const item = useWatchStore((state) => state.watchlist[slug]);
  const addWatchlist = useWatchStore((state) => state.addWatchlist);
  const setStatus = useWatchStore((state) => state.setWatchlistStatus);
  const removeWatchlist = useWatchStore((state) => state.removeWatchlist);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [justSaved, setJustSaved] = useState(false);

  useEffect(() => {
    let cancelled = false;
    createClient()
      .auth.getUser()
      .then(({ data }) => {
        if (!cancelled) setSignedIn(Boolean(data.user));
      })
      .catch(() => {
        if (!cancelled) setSignedIn(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const saved = Boolean(item && !item.deleted);

  if (!saved) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => {
            addWatchlist({ slug, anilistId, title, coverImage });
            setJustSaved(true);
          }}
          className="inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-chrono-border/40 bg-white/[0.04] px-5 text-sm font-bold text-white transition-colors hover:bg-white/[0.09]"
        >
          <Bookmark className="h-4 w-4 shrink-0" /> <span className="whitespace-nowrap">+ Watchlist</span>
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-4 text-sm font-bold text-emerald-200">
        <BookmarkCheck className="h-4 w-4" /> On your watchlist
      </span>
      <label className="sr-only" htmlFor={`watchlist-status-${slug}`}>
        Watchlist status for {title}
      </label>
      <select
        id={`watchlist-status-${slug}`}
        value={item.status}
        onChange={(event) =>
          setStatus(slug, event.target.value as WatchlistStatus)
        }
        className="min-h-[44px] rounded-full border border-chrono-border/40 bg-zinc-900 px-4 text-sm font-semibold text-white"
      >
        {WATCHLIST_STATUSES.map((status) => (
          <option key={status} value={status}>
            {WATCHLIST_STATUS_LABELS[status]}
          </option>
        ))}
      </select>
      <button
        type="button"
        onClick={() => removeWatchlist(slug)}
        className="inline-flex min-h-[44px] items-center rounded-full px-3 text-sm font-semibold text-chrono-text-muted transition-colors hover:text-white"
      >
        Remove
      </button>
      {justSaved && signedIn === false && (
        <p className="w-full text-xs text-chrono-text-muted">
          Saved on this device.{" "}
          <Link href="/?signin=1" className="font-bold text-chrono-primary hover:text-white">
            Sign in
          </Link>{" "}
          to sync your watchlist across devices.
        </p>
      )}
    </div>
  );
}
