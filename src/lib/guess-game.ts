/**
 * Daily Guess the Filler % game. Pure logic, seeded by UTC date.
 * Pool = the 8 ranked franchises (guess filler %) + every mapped
 * skippable arc block of 4+ eps (guess the arc's episode count),
 * so the game does not repeat the same 8 answers every week.
 * Numbers come straight from the arc maps via filler-shame.
 * Streak lives on the visitor's device only — no global leaderboard.
 */
import { buildArcShame, buildFillerShameTable } from "./charts/filler-shame.ts";
import { dateKey, seededPick } from "./roulette.ts";

export const MAX_GUESSES = 5;

export interface GuessChallenge {
  id: string;
  kind: "franchise-pct" | "arc-eps";
  /** What the player sees before guessing. Answer never in the prompt. */
  prompt: string;
  hint: string;
  /** filler % (1 decimal) or episode count (integer). */
  answer: number;
  unit: "%" | "eps";
  /** Reveal line with the real numbers, shown after win/lose. */
  reveal: string;
  verified: boolean;
}

let poolCache: GuessChallenge[] | null = null;

export function guessPool(): GuessChallenge[] {
  if (poolCache) return poolCache;
  const out: GuessChallenge[] = [];
  for (const row of buildFillerShameTable().ranked) {
    out.push({
      id: `pct:${row.franchiseName}`,
      kind: "franchise-pct",
      prompt: `${row.franchiseName} — what % of it is skippable filler?`,
      hint: `${row.totalEps.toLocaleString()} mapped episodes. Guess 0–60.`,
      answer: row.fillerPct,
      unit: "%",
      reveal: `${row.franchiseName} is ${row.fillerPct}% filler — ${row.fillerEps} of ${row.totalEps.toLocaleString()} episodes, ${row.hoursSaved} hours saved by skipping.${row.verified ? " Source-verified." : " Fan-mapped, not source-checked."}`,
      verified: row.verified,
    });
  }
  const seen = new Set<string>();
  for (const arc of buildArcShame(undefined, Number.MAX_SAFE_INTEGER)) {
    if (arc.eps < 4) continue;
    const id = `arc:${arc.franchiseName}:${arc.arcName}`;
    if (seen.has(id)) continue;
    seen.add(id);
    out.push({
      id,
      kind: "arc-eps",
      prompt: `${arc.franchiseName}: the "${arc.arcName}" filler block — how many episodes?`,
      hint: "Guess the episode count of this one mapped filler block.",
      answer: arc.eps,
      unit: "eps",
      reveal: `"${arc.arcName}" runs ${arc.eps} episodes — ${arc.hours} hours of your life, ${arc.pctOfSeries}% of ${arc.franchiseName}.${arc.verified ? " Source-verified." : " Fan-mapped, not source-checked."}`,
      verified: arc.verified,
    });
  }
  poolCache = out;
  return out;
}

export function dailyChallenge(now = new Date()): GuessChallenge {
  return seededPick(guessPool(), `guess-filler:${dateKey(now)}`);
}

export type GuessFeedback = "win" | "higher" | "lower";

/** Win tolerance: within 1 point for %, exact-ish (±1) for episode counts
 *  only when the block is huge; small blocks demand the exact number. */
export function isWinningGuess(challenge: GuessChallenge, guess: number): boolean {
  if (challenge.kind === "franchise-pct") return Math.abs(guess - challenge.answer) <= 1;
  return challenge.answer >= 40 ? Math.abs(guess - challenge.answer) <= 2 : guess === challenge.answer;
}

export function judgeGuess(challenge: GuessChallenge, guess: number): GuessFeedback {
  if (isWinningGuess(challenge, guess)) return "win";
  return guess < challenge.answer ? "higher" : "lower";
}

/** Emoji closeness for the share grid. Relative distance, so a % guess
 *  and an eps guess score on the same scale. */
export function guessEmoji(challenge: GuessChallenge, guess: number): string {
  if (isWinningGuess(challenge, guess)) return "🟩";
  const rel = Math.abs(guess - challenge.answer) / Math.max(challenge.answer, 1);
  return rel <= 0.25 ? "🟨" : "⬛";
}

/** Client-safe challenge: answer + reveal never leave the server.
 *  Guesses are judged by POST /api/guess-filler. */
export type PublicGuessChallenge = Omit<GuessChallenge, "answer" | "reveal">;
export function toPublicChallenge(c: GuessChallenge): PublicGuessChallenge {
  return { id: c.id, kind: c.kind, prompt: c.prompt, hint: c.hint, unit: c.unit, verified: c.verified };
}
/** Share text carries the emoji grid only — never the answer/reveal,
 *  so posting it cannot spoil today's board for anyone else. */
export function shareGrid(emojis: string[], won: boolean, day: string): string {
  const score = won ? `${emojis.length}/${MAX_GUESSES}` : `X/${MAX_GUESSES}`;
  return `🗑️ Guess the Filler ${day} — ${score}\n${emojis.join("")}\nPlay: https://aniwatchorder.cc/play`;
}

export interface StreakState {
  streak: number;
  best: number;
  lastPlayedDay: string | null;
  lastWon: boolean;
}

/** Pure streak transition. Same-day replay never double-counts;
 *  a win the day after a win extends, any gap or loss resets to
 *  (win ? 1 : 0). */
export function nextStreak(prev: StreakState, day: string, won: boolean): StreakState {
  if (prev.lastPlayedDay === day) return prev;
  const yesterday = new Date(`${day}T00:00:00Z`);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  const consecutive = prev.lastPlayedDay === yesterday.toISOString().slice(0, 10);
  const streak = won ? (consecutive && prev.lastWon ? prev.streak + 1 : 1) : 0;
  return { streak, best: Math.max(prev.best, streak), lastPlayedDay: day, lastWon: won };
}

export const GUESS_STORAGE_KEY = "myaniwatchorder-guess-filler-v1";
