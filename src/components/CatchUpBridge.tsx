"use client";

import { useEffect, useMemo, useState } from "react";
import {
  buildCatchUpRedditMarkdown,
  catchUpFinishDate,
  computeCatchUp,
  decodeCatchUpParam,
  encodeCatchUpParam,
  type CatchUpEntry,
} from "@/lib/catch-up";
import {
  downloadIcsFile,
  generateWatchCalendarIcs,
} from "@/lib/calendar-generator";

/**
 * Catch-Up Bridge: pick where you dropped off, get the minimum-canon path
 * to the latest entry. State round-trips through a validated `?cu=` param
 * so a shared link shows the recipient the same plan.
 */
export function CatchUpBridge({
  franchiseName,
  slug,
  entries,
}: {
  franchiseName: string;
  slug: string;
  entries: CatchUpEntry[];
}) {
  const [lastWatchedIndex, setLastWatchedIndex] = useState(-1);
  const [episodeInput, setEpisodeInput] = useState("");
  const [skipFiller, setSkipFiller] = useState(true);
  const [pace, setPace] = useState(3);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);
  const [icsError, setIcsError] = useState<string | null>(null);

  // Hydrate from a shared ?cu= link (validated; malformed = defaults).
  useEffect(() => {
    const decoded = decodeCatchUpParam(
      new URLSearchParams(window.location.search).get("cu"),
      entries.length,
    );
    if (decoded) {
      // One-time hydration from the shared ?cu= URL param; server renders
      // defaults, so this must run post-mount to avoid hydration mismatch.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLastWatchedIndex(decoded.lastWatchedIndex);
      setEpisodeInput(
        decoded.lastWatchedEpisode ? String(decoded.lastWatchedEpisode) : "",
      );
      setSkipFiller(decoded.skipFiller);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selected = lastWatchedIndex >= 0 ? entries[lastWatchedIndex] : undefined;
  const selectedEpisodes = selected
    ? (selected.innerOrder?.totalEpisodes ?? selected.episodeCount ?? 1)
    : 1;
  const lastWatchedEpisode = episodeInput ? Number(episodeInput) : undefined;

  const result = useMemo(
    () =>
      computeCatchUp(entries, {
        lastWatchedIndex,
        lastWatchedEpisode:
          lastWatchedEpisode && Number.isFinite(lastWatchedEpisode)
            ? lastWatchedEpisode
            : undefined,
        skipFiller,
      }),
    [entries, lastWatchedIndex, lastWatchedEpisode, skipFiller],
  );

  const finish = catchUpFinishDate(result.episodesToWatch, pace, new Date());

  const shareUrl = () => {
    const url = new URL(window.location.href);
    url.searchParams.set(
      "cu",
      encodeCatchUpParam({
        lastWatchedIndex,
        lastWatchedEpisode:
          lastWatchedEpisode && Number.isFinite(lastWatchedEpisode)
            ? lastWatchedEpisode
            : undefined,
        skipFiller,
      }),
    );
    return url.toString();
  };

  const syncUrl = (index: number, episode: string, skip: boolean) => {
    const url = new URL(window.location.href);
    url.searchParams.set(
      "cu",
      encodeCatchUpParam({
        lastWatchedIndex: index,
        lastWatchedEpisode: episode ? Number(episode) : undefined,
        skipFiller: skip,
      }),
    );
    window.history.replaceState(null, "", url.toString());
  };

  const handleCopy = async () => {
    const droppedAt = selected
      ? lastWatchedEpisode
        ? `${selected.title} episode ${lastWatchedEpisode}`
        : selected.title
      : undefined;
    const markdown = buildCatchUpRedditMarkdown(franchiseName, result, {
      url: shareUrl(),
      droppedAt,
      skipFiller,
    });
    try {
      await navigator.clipboard.writeText(markdown);
      setCopyError(null);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
      setCopyError("Copy failed — your browser blocked clipboard access.");
    }
  };

  const handleIcs = () => {
    const remaining = result.plan
      .filter((p) => p.episodesToWatch > 0)
      .map((p) => {
        const source = entries.find((e) => e.id === p.id);
        return {
          title: p.title,
          episodeCount: p.episodesToWatch,
          durationMinutes: source?.durationMinutes ?? 24,
          tier: p.tier,
        };
      });
    try {
      const today = new Date();
      const startDate = today.toISOString().slice(0, 10);
      const ics = generateWatchCalendarIcs(
        `${franchiseName} catch-up`,
        remaining as Parameters<typeof generateWatchCalendarIcs>[1],
        { startDate, episodesPerDay: Math.max(1, pace), watchStartTime: "20:00" },
      );
      downloadIcsFile(`myaniwatchorder-${slug}-catch-up.ics`, ics);
      setIcsError(null);
    } catch (err) {
      setIcsError(
        err instanceof Error ? err.message : "Couldn't build that schedule.",
      );
    }
  };

  const inputClass =
    "min-h-[44px] w-full min-w-0 rounded-xl border border-chrono-border/50 bg-white/5 px-3 text-sm text-white";
  const buttonClass =
    "inline-flex min-h-[44px] items-center justify-center rounded-full border border-chrono-border/60 bg-white/5 px-4 text-sm font-semibold text-white hover:border-chrono-primary/50 transition-colors";

  return (
    <section
      id="catch-up"
      aria-label="Catch-up bridge"
      className="mx-auto mt-12 max-w-3xl rounded-2xl border border-chrono-border/30 bg-chrono-surface/30 p-5 sm:p-6 text-left"
    >
      <h2 className="text-xl font-bold text-white">Catch-Up Bridge</h2>
      <p className="mt-1 text-sm leading-6 text-chrono-text-muted">
        Where did you drop off? Pick the last entry you watched and get the
        minimum-canon path to the latest entry — episodes, hours, and a
        schedule you can drop into your calendar.
      </p>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="block text-sm font-semibold text-white">
          Last entry watched
          <select
            className={`${inputClass} mt-1`}
            value={lastWatchedIndex}
            onChange={(e) => {
              const index = Number(e.target.value);
              setLastWatchedIndex(index);
              setEpisodeInput("");
              syncUrl(index, "", skipFiller);
            }}
          >
            <option value={-1}>Haven&apos;t started yet</option>
            {entries.map((entry, i) => (
              <option key={entry.id} value={i}>
                {i + 1}. {entry.title}
              </option>
            ))}
          </select>
        </label>

        {selected && selectedEpisodes > 1 ? (
          <label className="block text-sm font-semibold text-white">
            Episode you reached (optional)
            <input
              className={`${inputClass} mt-1`}
              type="number"
              inputMode="numeric"
              min={1}
              max={selectedEpisodes}
              placeholder={`of ${selectedEpisodes}`}
              value={episodeInput}
              onChange={(e) => {
                setEpisodeInput(e.target.value);
                syncUrl(lastWatchedIndex, e.target.value, skipFiller);
              }}
            />
          </label>
        ) : (
          <div className="hidden sm:block" aria-hidden="true" />
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="button"
          aria-pressed={skipFiller}
          className={`${buttonClass} ${skipFiller ? "border-chrono-primary/70 text-chrono-primary" : ""}`}
          onClick={() => {
            const next = !skipFiller;
            setSkipFiller(next);
            syncUrl(lastWatchedIndex, episodeInput, next);
          }}
        >
          Skip filler / optional entries: {skipFiller ? "On" : "Off"}
        </button>
        <label className="flex min-h-[44px] items-center gap-2 text-sm font-semibold text-white">
          Pace
          <input
            className="min-h-[44px] w-20 rounded-xl border border-chrono-border/50 bg-white/5 px-3 text-sm text-white"
            type="number"
            inputMode="numeric"
            min={1}
            max={50}
            value={pace}
            onChange={(e) => setPace(Math.max(1, Number(e.target.value) || 1))}
          />
          eps/day
        </label>
      </div>

      <div className="mt-4 rounded-xl border border-chrono-border/30 bg-white/[0.03] p-4">
        {result.caughtUp ? (
          <p className="text-sm leading-6 text-chrono-text-muted">
            You&apos;re already caught up — nothing canon is left after{" "}
            {selected ? selected.title : "that point"}. New entries will
            appear here when they air.
          </p>
        ) : (
          <>
            <p className="text-sm leading-6 text-chrono-text-muted">
              <strong className="text-white">
                {result.entriesLeft}{" "}
                {result.entriesLeft === 1 ? "entry" : "entries"} ·{" "}
                {result.episodesToWatch} episodes · about {result.totalHours}{" "}
                hours
              </strong>{" "}
              to catch up
              {skipFiller && result.fillerSkipped > 0
                ? `, skipping ${result.fillerSkipped} filler/optional episodes`
                : ""}
              {!skipFiller && result.fillerIncluded > 0
                ? `, including ${result.fillerIncluded} filler episodes`
                : ""}
              .
              {finish && finish.days > 0
                ? ` At ${pace} eps/day you finish in ${finish.days} ${finish.days === 1 ? "day" : "days"} (${finish.finish.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}).`
                : ""}
              {result.assumedDurationEntries > 0
                ? ` Runtime assumes 24m episodes for ${result.assumedDurationEntries} ${result.assumedDurationEntries === 1 ? "entry" : "entries"} without listed durations.`
                : ""}
            </p>
            <ol className="mt-3 space-y-1 text-sm text-chrono-text-muted">
              {result.plan
                .filter((p) => p.episodesToWatch > 0)
                .slice(0, 8)
                .map((p, i) => (
                  <li key={p.id} className="break-words">
                    {i + 1}. {p.title} — {p.episodesToWatch}{" "}
                    {p.episodesToWatch === 1 ? "episode" : "episodes"}
                  </li>
                ))}
              {result.entriesLeft > 8 && (
                <li>+{result.entriesLeft - 8} more entries in the full plan</li>
              )}
            </ol>
          </>
        )}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className={buttonClass} onClick={handleCopy}>
          {copied ? "Copied!" : "Copy catch-up plan (Reddit Markdown)"}
        </button>
        {!result.caughtUp && (
          <button type="button" className={buttonClass} onClick={handleIcs}>
            Download .ics schedule
          </button>
        )}
      </div>
      {(copyError || icsError) && (
        <p role="alert" className="mt-2 text-sm text-amber-200">
          {copyError ?? icsError}
        </p>
      )}
    </section>
  );
}
