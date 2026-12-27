"use client";

import { useState, useSyncExternalStore } from "react";
import { pollForWeek } from "@/lib/poll";

/**
 * Weekly debate poll. Vote is stored on this device only
 * (localStorage) — no global tally exists, and we say so instead of
 * faking percentages. The real fight happens on Discord/Bluesky.
 */
export function PollOfWeek() {
  const { poll, week, storageKey } = pollForWeek();
  const [sessionPick, setSessionPick] = useState<string | null>(null);
  const storedPick = useSyncExternalStore(
    () => () => {},
    () => {
      try {
        return window.localStorage.getItem(storageKey);
      } catch {
        return null;
      }
    },
    () => null
  );
  const pick = sessionPick ?? storedPick;

  function vote(option: string) {
    setSessionPick(option);
    try {
      window.localStorage.setItem(storageKey, option);
    } catch {
      // Private mode: vote still shows for this visit.
    }
  }

  return (
    <section
      aria-label="Debate poll of the week"
      className="rounded-2xl border border-amber-400/40 bg-amber-400/[0.07] p-5"
    >
      <p className="text-xs font-black uppercase tracking-[0.25em] text-amber-400">
        🗳️ Debate poll · week {week}
      </p>
      <h2 className="mt-2 text-xl font-black text-white">{poll.question}</h2>
      <p className="mt-1 text-sm text-zinc-300">{poll.context}</p>
      <div className="mt-4 grid gap-2">
        {poll.options.map((option) => {
          const chosen = pick === option;
          return (
            <button
              key={option}
              type="button"
              onClick={() => vote(option)}
              aria-pressed={chosen}
              className={`min-h-[44px] rounded-xl border px-4 py-2.5 text-left text-sm font-bold transition-colors ${
                chosen
                  ? "border-amber-400 text-white"
                  : "border-white/15 text-zinc-200 hover:border-amber-400/60 hover:text-amber-200"
              }`}
            >
              <span className="relative flex items-center justify-between gap-3">
                <span>{option}</span>
                {chosen ? <span className="text-xs font-black text-amber-300">your pick ✓</span> : null}
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-xs leading-5 text-zinc-400">
        {pick
          ? "Counted on your device only — we do not fake a global tally. "
          : "Your vote stays on your device; no fake global percentages here. "}
        Take the fight public:{" "}
        <a
          href="https://discord.gg/xXQYPUNum"
          target="_blank"
          rel="noopener noreferrer"
          className="font-bold text-amber-300 hover:text-amber-200"
        >
          Discord
        </a>{" "}
        or{" "}
        <a
          href="https://bsky.app/profile/watchorderhq.bsky.social"
          target="_blank"
          rel="noopener noreferrer"
          className="font-bold text-amber-300 hover:text-amber-200"
        >
          Bluesky
        </a>
        . New question every week.
      </p>
    </section>
  );
}
