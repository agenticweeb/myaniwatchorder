"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { tierLabel } from "@/lib/share/reddit-markdown";

export interface CompactOrderEntry {
  id: string;
  title: string;
  coverImage?: string;
  format?: string;
  episodeCount?: number;
  episodeRange?: string;
  tier?: string;
  note?: string;
  arcRanges?: string;
}

/**
 * Compact, dense watch-order table — the bookmark/screenshot format.
 * Server-rendered to HTML on first paint (client component, but Next.js
 * renders it on the server), so every entry is crawlable without JS.
 * Hide-titles mode is the spoiler-safe view: titles and notes are
 * replaced, order/format/episodes/tier stay visible.
 */
export function CompactOrderTable({
  franchiseName,
  pathName,
  totalEntries,
  totalEpisodes,
  totalDuration,
  entries,
}: {
  franchiseName: string;
  pathName: string;
  totalEntries: number;
  totalEpisodes: number;
  totalDuration: string;
  entries: CompactOrderEntry[];
}) {
  const [hideTitles, setHideTitles] = useState(false);

  return (
    <section
      className="max-w-4xl mx-auto mt-14 space-y-4"
      aria-labelledby="complete-order-table-title"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="complete-order-table-title" className="text-xl font-extrabold text-white">
            Complete {franchiseName} Watch Order ({pathName})
          </h2>
          <span className="text-xs text-chrono-text-dim">
            {totalEntries} entries · {totalEpisodes} episodes · {totalDuration}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setHideTitles((v) => !v)}
          aria-pressed={hideTitles}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-chrono-border/60 bg-white/5 px-4 text-sm font-semibold text-white hover:border-chrono-primary/50 transition-colors"
        >
          {hideTitles ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
          {hideTitles ? "Show titles" : "Hide titles (spoiler-safe)"}
        </button>
      </div>
      <div className="overflow-x-auto rounded-2xl border border-chrono-border/30 bg-chrono-surface/30">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-chrono-border/25 bg-white/[0.03] text-[10px] uppercase tracking-wider text-chrono-text-dim">
            <tr>
              <th className="px-3 py-2.5">#</th>
              <th className="px-3 py-2.5">Title</th>
              <th className="px-3 py-2.5">Format</th>
              <th className="px-3 py-2.5">Episodes</th>
              <th className="px-3 py-2.5">Tier</th>
              <th className="px-3 py-2.5">Notes</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-chrono-border/15">
            {entries.map((entry, idx) => (
              <tr key={`${entry.id}-${idx}`} className="align-top hover:bg-white/[0.02]">
                <td className="px-3 py-2 font-mono text-chrono-text-dim">{idx + 1}</td>
                <td className="px-3 py-2 font-bold text-white">
                  {hideTitles ? (
                    <span className="text-chrono-text-dim">Hidden title</span>
                  ) : (
                    <span className="flex items-center gap-3">
                      {entry.coverImage ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={entry.coverImage} alt={`${entry.title} cover`} loading="lazy" className="h-14 w-10 shrink-0 rounded-md object-cover" />
                      ) : null}
                      <span>{entry.title}</span>
                    </span>
                  )}
                </td>
                <td className="px-3 py-2 text-chrono-text-muted">{entry.format}</td>
                <td className="px-3 py-2 font-mono text-chrono-text-muted">
                  {entry.episodeRange
                    ? `Eps ${entry.episodeRange}`
                    : `${entry.episodeCount || 1}`}
                </td>
                <td className="px-3 py-2 font-bold text-chrono-primary">
                  {tierLabel(entry.tier)}
                </td>
                <td className="px-3 py-2 text-chrono-text-dim max-w-md">
                  {hideTitles ? (
                    <span>Hidden in spoiler-safe mode</span>
                  ) : (
                    <>
                      {entry.note}
                      {entry.arcRanges ? (
                        <span className="block mt-1 text-[11px] text-chrono-text-muted">
                          Arcs: {entry.arcRanges}
                        </span>
                      ) : null}
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
