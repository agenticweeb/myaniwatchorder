"use client";

import { useMemo, useState } from "react";
import { computeCatchUpDeadline, daysUntil } from "@/lib/catchup";

/**
 * Catch-Up Deadline calculator: "Can I catch up before the sequel drops?"
 * Franchise totals come from the guide. Premiere date pre-fills from the
 * snapshot next-episode or an explicit date in matched news when available;
 * otherwise the fan picks it. Math lives in src/lib/catchup.ts.
 */
export function CatchUpCalculator({
  franchiseName,
  totalEpisodes,
  fillerEpisodes,
  initialPremiereDate = "",
  premiereSourceLabel = null,
}: {
  franchiseName: string;
  totalEpisodes: number;
  fillerEpisodes: number;
  initialPremiereDate?: string;
  premiereSourceLabel?: string | null;
}) {
  const [watched, setWatched] = useState("");
  const [date, setDate] = useState(initialPremiereDate);
  const [skipFiller, setSkipFiller] = useState(fillerEpisodes > 0);

  const result = useMemo(
    () =>
      computeCatchUpDeadline({
        totalEpisodes,
        watchedEpisodes: Number(watched) || 0,
        fillerEpisodes,
        skipFiller,
        daysLeft: date ? daysUntil(date) : null,
      }),
    [totalEpisodes, watched, fillerEpisodes, skipFiller, date],
  );

  if (totalEpisodes <= 0) return null;

  return (
    <section
      aria-label={`Catch-up calculator for ${franchiseName}`}
      className="mt-10 rounded-2xl border border-amber-400/25 bg-amber-400/[0.06] p-5"
    >
      <h2 className="text-xl font-black text-white">
        ⏳ Can you catch up before the sequel drops?
      </h2>
      <p className="mt-1 text-sm text-zinc-400">
        {franchiseName} runs {totalEpisodes.toLocaleString()} episodes
        {fillerEpisodes > 0
          ? `, ${fillerEpisodes.toLocaleString()} of them skippable filler`
          : ""}
        . Tell us where you stopped and when premiere day is — we do the
        panic math (24 minutes an episode).
      </p>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <label className="block text-sm font-bold text-zinc-200">
          Episodes watched
          <input
            type="number"
            inputMode="numeric"
            min={0}
            max={totalEpisodes}
            value={watched}
            onChange={(e) => setWatched(e.target.value)}
            placeholder="0"
            className="mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-black/40 px-3 text-white"
          />
        </label>
        <label className="block text-sm font-bold text-zinc-200">
          Premiere date
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-black/40 px-3 text-white [color-scheme:dark]"
          />
        </label>
        {fillerEpisodes > 0 ? (
          <label className="flex min-h-[44px] items-end gap-2 pb-1 text-sm font-bold text-zinc-200">
            <input
              type="checkbox"
              checked={skipFiller}
              onChange={(e) => setSkipFiller(e.target.checked)}
              className="h-5 w-5 accent-amber-400"
            />
            Skip estimated filler (up to {fillerEpisodes.toLocaleString()} eps)
          </label>
        ) : null}
      </div>

      <p className="mt-4 text-base font-bold text-amber-200" role="status">
        {result.verdictText}
      </p>
      <p className="mt-1 text-xs text-zinc-500">
        {result.epsToWatch.toLocaleString()} episodes to watch · about{" "}
        {result.hours} hours
        {result.fillerSkipped > 0
          ? ` · skipping ${result.fillerSkipped.toLocaleString()} filler`
          : ""}
        {result.hoursPerDay != null && result.verdict !== "done"
          ? ` · ${result.hoursPerDay} hours a day`
          : ""}
        {premiereSourceLabel && date === initialPremiereDate
          ? `. Premiere date pre-filled: ${premiereSourceLabel}. Change it if your region differs.`
          : ". Premiere date is yours to set."}
        {fillerEpisodes > 0
          ? " Filler count is a franchise-wide estimate, clamped to your unwatched remainder — exactly how much sits ahead of your stopping point varies."
          : ""}
      </p>
    </section>
  );
}
