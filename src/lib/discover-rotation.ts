/**
 * Discover anti-static helpers. Pure + deterministic: the SSR lane
 * order rotates by UTC date seed (crawlable base, different daily),
 * the weekday lane names the day's mood, and roast lines escalate
 * when a visitor keeps shuffling instead of watching anything.
 */
import { dateKey, seededShuffle } from "./roulette.ts";

/** Lane order for a given day. Same input order + same date = same
 *  output on server and client; tomorrow reshuffles. */
export function dailyLaneOrder<T extends { label: string }>(lanes: readonly T[], now = new Date()): T[] {
  return seededShuffle(lanes, `discover-lanes:${dateKey(now)}`);
}

export interface WeekdayLane {
  day: string;
  label: string;
  emoji: string;
  genres: string[];
  blurb: string;
}

/** Index = Date.getUTCDay() (0 = Sunday). */
export const WEEKDAY_LANES: WeekdayLane[] = [
  { day: "Sunday", label: "Sunday slow burn", emoji: "🌇", genres: ["Drama", "Romance"], blurb: "One cour, full feelings, Monday can wait." },
  { day: "Monday", label: "Monday cozy reset", emoji: "🍵", genres: ["Slice of Life", "Comedy"], blurb: "Monday already fought you. Watch something that will not." },
  { day: "Tuesday", label: "Tuesday brain on", emoji: "🧠", genres: ["Psychological", "Mystery", "Thriller"], blurb: "Midweek twists you will argue about at 2am." },
  { day: "Wednesday", label: "Wednesday weird worlds", emoji: "🌀", genres: ["Sci-Fi", "Fantasy", "Supernatural"], blurb: "Halfway through the week, fully out of this world." },
  { day: "Thursday", label: "Thursday hype", emoji: "🔥", genres: ["Action"], blurb: "Sakuga now, weekend plans later." },
  { day: "Friday", label: "Friday movie energy", emoji: "🍿", genres: ["Adventure", "Fantasy", "Action"], blurb: "Big worlds, zero homework, start tonight." },
  { day: "Saturday", label: "Saturday cry properly", emoji: "😭", genres: ["Drama", "Romance", "Slice of Life"], blurb: "No work tomorrow. Feel everything." },
];

export function weekdayLane(now = new Date()): WeekdayLane {
  return WEEKDAY_LANES[now.getUTCDay()];
}

const SHUFFLE_ROASTS = [
  "Fresh picks. No excuses now.",
  "Shuffled again. The shows are not the problem.",
  "Third shuffle. Pick one, coward.",
  "You are browsing like it is a genre.",
  "The algorithm is tired. So is your watchlist.",
  "At this point the shuffle button is your favourite anime.",
  "Legend says you will watch something. Eventually.",
];

/** Roast for the Nth shuffle (1-based), escalating, then stays savage. */
export function shuffleRoast(count: number): string {
  if (count <= 0) return "Not feeling these? Shuffle the lane.";
  return SHUFFLE_ROASTS[Math.min(count - 1, SHUFFLE_ROASTS.length - 1)];
}

const REROLL_ROASTS = [
  "One pull. That is your show. Or reroll, we know you will.",
  "Rerolled. Fate is disappointed in you.",
  "Again? The roulette has feelings too.",
  "You do not want a pick, you want a slot machine.",
  "Fine. One more. Then you watch it. Deal?",
  "The wheel spins, the backlog grows.",
];

export function rerollRoast(count: number): string {
  if (count <= 0) return REROLL_ROASTS[0];
  return REROLL_ROASTS[Math.min(count, REROLL_ROASTS.length - 1)];
}

/** Shuffle that deprioritizes watchlisted titles: they sink to the
 *  back instead of vanishing, so the badge can still show. */
export function shuffleDeprioritizing<T extends { slug: string; anilistId: number }>(
  items: readonly T[],
  watchlistKeys: ReadonlySet<string>,
  seedText: string
): T[] {
  const shuffled = seededShuffle(items, seedText);
  const fresh = shuffled.filter((i) => !watchlistKeys.has(i.slug) && !watchlistKeys.has(String(i.anilistId)));
  const owned = shuffled.filter((i) => watchlistKeys.has(i.slug) || watchlistKeys.has(String(i.anilistId)));
  return [...fresh, ...owned];
}
