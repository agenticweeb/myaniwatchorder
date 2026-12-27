/**
 * Catch-Up Deadline math: "Can I catch up before the sequel drops?"
 * Pure helpers (no DOM), unit-tested in Node. The niche nobody else
 * computes: episodes left + filler-skip option + hours + hours/day
 * against a real deadline. Numbers come from the caller (franchise
 * totals); episode length defaults to 24m and is stated, never hidden.
 */

export type CatchUpVerdict =
  | "done"
  | "easy"
  | "grind"
  | "brutal"
  | "impossible"
  | "no-deadline";

export interface CatchUpDeadlineInput {
  totalEpisodes: number;
  watchedEpisodes?: number;
  /** Skippable filler episodes inside the unwatched remainder. */
  fillerEpisodes?: number;
  skipFiller?: boolean;
  /** Whole days until the sequel/premiere. Null = no date picked yet. */
  daysLeft?: number | null;
  episodeMinutes?: number;
}

export interface CatchUpDeadlineResult {
  epsRemaining: number;
  fillerSkipped: number;
  epsToWatch: number;
  hours: number;
  hoursPerDay: number | null;
  epsPerDay: number | null;
  verdict: CatchUpVerdict;
  verdictText: string;
}

const DEFAULT_EPISODE_MINUTES = 24;

function cleanCount(value: number | undefined): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? Math.floor(value)
    : 0;
}

export function computeCatchUpDeadline(
  input: CatchUpDeadlineInput,
): CatchUpDeadlineResult {
  const total = cleanCount(input.totalEpisodes);
  const watched = Math.min(cleanCount(input.watchedEpisodes), total);
  const epsRemaining = total - watched;
  const filler = Math.min(cleanCount(input.fillerEpisodes), epsRemaining);
  const fillerSkipped = input.skipFiller ? filler : 0;
  const epsToWatch = epsRemaining - fillerSkipped;
  const minutes =
    typeof input.episodeMinutes === "number" && input.episodeMinutes > 0
      ? input.episodeMinutes
      : DEFAULT_EPISODE_MINUTES;
  const hours = Math.round(((epsToWatch * minutes) / 60) * 10) / 10;

  if (epsToWatch === 0) {
    return {
      epsRemaining,
      fillerSkipped,
      epsToWatch,
      hours,
      hoursPerDay: 0,
      epsPerDay: 0,
      verdict: "done",
      verdictText: "Already caught up. Nothing between you and premiere day.",
    };
  }

  const daysLeft =
    typeof input.daysLeft === "number" && Number.isFinite(input.daysLeft)
      ? Math.floor(input.daysLeft)
      : null;

  if (daysLeft === null) {
    return {
      epsRemaining,
      fillerSkipped,
      epsToWatch,
      hours,
      hoursPerDay: null,
      epsPerDay: null,
      verdict: "no-deadline",
      verdictText: `${epsToWatch} episodes, about ${hours} hours. Pick the premiere date and we do the panic math.`,
    };
  }

  if (daysLeft <= 0) {
    return {
      epsRemaining,
      fillerSkipped,
      epsToWatch,
      hours,
      hoursPerDay: null,
      epsPerDay: null,
      verdict: "impossible",
      verdictText: `Premiere is here and ${epsToWatch} episodes (${hours} hours) remain. Dodge spoilers, binge after.`,
    };
  }

  const hoursPerDay = Math.round((hours / daysLeft) * 10) / 10;
  const epsPerDay = Math.round((epsToWatch / daysLeft) * 10) / 10;

  let verdict: CatchUpVerdict;
  let verdictText: string;
  if (hoursPerDay <= 1) {
    verdict = "easy";
    verdictText = `Easy. ${epsPerDay} episodes a day (${hoursPerDay}h) and you walk into premiere day clean.`;
  } else if (hoursPerDay <= 3) {
    verdict = "grind";
    verdictText = `Real grind: ${epsPerDay} episodes a day, ${hoursPerDay} hours daily. Doable if the group chat shuts up.`;
  } else if (hoursPerDay <= 6) {
    verdict = "brutal";
    verdictText = `Brutal. ${hoursPerDay} hours a day, every day. Cancel plans or skip filler harder.`;
  } else {
    verdict = "impossible";
    verdictText = `${hoursPerDay} hours a day is not a schedule, it is a cry for help. Watch the essential arcs, catch the rest after.`;
  }

  return {
    epsRemaining,
    fillerSkipped,
    epsToWatch,
    hours,
    hoursPerDay,
    epsPerDay,
    verdict,
    verdictText,
  };
}

/** Whole days from today (local) to an ISO date input value. Null if invalid. */
export function daysUntil(dateValue: string, now: Date = new Date()): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateValue);
  if (!match) return null;
  const target = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (Number.isNaN(target.getTime())) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}
