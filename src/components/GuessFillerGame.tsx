"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  GUESS_STORAGE_KEY, MAX_GUESSES, nextStreak, shareGrid,
  type GuessFeedback, type PublicGuessChallenge, type StreakState,
} from "@/lib/guess-game";

interface GuessResult { value: number; feedback: GuessFeedback; emoji: string }
interface StoredGame { streak: StreakState; day: string; results: GuessResult[]; reveal?: string }

/** Daily game. Answer/reveal stay server-side; POST /api/guess-filler judges. */
export function GuessFillerGame({ challenge, day }: { challenge: PublicGuessChallenge; day: string }) {
  const [input, setInput] = useState("");
  const [session, setSession] = useState<StoredGame | null>(null);
  const [judging, setJudging] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const storedRaw = useSyncExternalStore(
    () => () => {},
    () => { try { return window.localStorage.getItem(GUESS_STORAGE_KEY); } catch { return null; } },
    () => null
  );
  const stored = useMemo<StoredGame | null>(() => {
    try {
      const parsed = storedRaw ? JSON.parse(storedRaw) : null;
      return parsed && Array.isArray(parsed.results) ? parsed as StoredGame : null;
    } catch { return null; }
  }, [storedRaw]);

  useEffect(() => {
    const clientDay = new Date().toISOString().slice(0, 10);
    if (clientDay !== day) {
      try {
        if (window.sessionStorage.getItem("guess-rollover") !== clientDay) {
          window.sessionStorage.setItem("guess-rollover", clientDay);
          window.location.reload();
        }
      } catch { /* best-effort */ }
    }
  }, [day]);

  const game: StoredGame = session ?? (stored?.day === day ? stored : {
    streak: stored?.streak ?? { streak: 0, best: 0, lastPlayedDay: null, lastWon: false },
    day, results: [],
  });
  const results = game.results;
  const won = results.length > 0 && results[results.length - 1].feedback === "win";
  const done = won || results.length >= MAX_GUESSES;
  const emojis = results.map((r) => r.emoji);

  function persist(next: StoredGame) {
    setSession(next);
    try { window.localStorage.setItem(GUESS_STORAGE_KEY, JSON.stringify(next)); } catch { /* device-only */ }
  }

  async function submit() {
    const value = Math.round(Number(input) * 10) / 10;
    if (!Number.isFinite(value) || value < 0 || done || judging) return;
    if (results.some((r) => r.value === value)) {
      setError(`You already guessed ${value}${challenge.unit}. The filler has not moved.`);
      return;
    }
    setError(""); setJudging(true);
    try {
      const res = await fetch("/api/guess-filler", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ guess: value, attempt: results.length + 1 }),
      });
      if (!res.ok) throw new Error(`judge ${res.status}`);
      const verdict = await res.json() as { feedback: GuessFeedback; emoji: string; reveal?: string };
      const nextResults = [...results, { value, feedback: verdict.feedback, emoji: verdict.emoji }];
      const finished = verdict.feedback === "win" || nextResults.length >= MAX_GUESSES;
      persist({
        streak: finished ? nextStreak(game.streak, day, verdict.feedback === "win") : game.streak,
        day, results: nextResults, reveal: verdict.reveal,
      });
      setInput("");
    } catch {
      setError("Judge unreachable — guess not counted. Try again.");
    } finally { setJudging(false); }
  }

  async function copyShare() {
    try { await navigator.clipboard.writeText(shareGrid(emojis, won, day)); setCopied(true); }
    catch { setCopied(false); }
  }

  return (
    <section aria-label="Guess the filler game" className="rounded-2xl border border-amber-400/40 bg-amber-400/[0.06] p-5">
      <p className="text-xs font-black uppercase tracking-[0.25em] text-amber-400">🗑️ Daily game · {day} (UTC)</p>
      <h2 className="mt-2 text-2xl font-black leading-snug text-white">{challenge.prompt}</h2>
      <p className="mt-1 text-sm text-zinc-300">{challenge.hint} {MAX_GUESSES} guesses. Higher/lower after each miss.
        {challenge.verified ? " Source-verified numbers." : " Fan-mapped numbers, labelled as such."}</p>
      <ol className="mt-4 grid gap-2">
        {results.map((r, i) => (
          <li key={i} className="flex items-center justify-between rounded-xl border border-white/15 bg-black/30 px-4 py-2.5 text-sm font-bold text-white">
            <span>{r.emoji} Guess {i + 1}: {r.value}{challenge.unit}</span>
            <span className={r.feedback === "win" ? "text-emerald-300" : "text-amber-300"}>
              {r.feedback === "win" ? "NAILED IT 🎉" : r.feedback === "higher" ? "Higher ↑ (more filler than that)" : "Lower ↓ (less filler than that)"}
            </span>
          </li>
        ))}
      </ol>
      {!done ? (
        <div className="mt-4">
          <div className="flex flex-wrap gap-2">
            <label className="sr-only" htmlFor="guess-filler-input">Your guess in {challenge.unit}</label>
            <input id="guess-filler-input" inputMode="decimal" value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") void submit(); }}
              placeholder={challenge.unit === "%" ? "e.g. 35" : "e.g. 24"}
              className="min-h-[44px] w-32 rounded-full border border-white/20 bg-black/40 px-4 text-sm font-bold text-white placeholder:text-zinc-500" />
            <button type="button" onClick={() => void submit()} disabled={judging}
              className="min-h-[44px] rounded-full bg-amber-400 px-5 text-sm font-black text-black hover:bg-amber-300 disabled:opacity-60">
              {judging ? "Judging…" : `Guess (${MAX_GUESSES - results.length} left)`}
            </button>
          </div>
          {error ? <p role="alert" className="mt-2 text-sm font-bold text-red-300">{error}</p> : null}
        </div>
      ) : (
        <div className="mt-4">
          <p className="text-base font-black text-white">
            {won ? `You got it in ${results.length}. Filler scholar status: confirmed.` : "Out of guesses. The filler wins today."}
          </p>
          {game.reveal ? <p className="mt-1 text-sm text-zinc-200">{game.reveal}</p> : null}
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={copyShare}
              className="min-h-[44px] rounded-full bg-amber-400 px-5 text-sm font-black text-black hover:bg-amber-300">
              {copied ? "Copied ✓" : "Copy emoji grid"}
            </button>
            <Link href="/charts/filler-hall-of-shame"
              className="inline-flex min-h-[44px] items-center rounded-full border border-white/25 px-5 text-sm font-black text-white hover:border-amber-400/70">
              See the full ranking →
            </Link>
          </div>
          <pre className="mt-3 whitespace-pre-wrap rounded-xl border border-white/10 bg-black/30 p-3 text-xs text-zinc-300">{shareGrid(emojis, won, day)}</pre>
        </div>
      )}
      <p className="mt-4 text-xs leading-5 text-zinc-400">
        Streak on this device: <strong className="text-amber-300">{game.streak.streak} day{game.streak.streak === 1 ? "" : "s"}</strong>
        {" "}(best {game.streak.best}). Device-only — no global leaderboard, no fake counts. New challenge at UTC midnight.
      </p>
    </section>
  );
}
