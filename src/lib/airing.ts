/** Pure airing-rail time logic. nowSec is injected so tests can mock
 *  before/after an episode airs; the client ticks it every 30s. */
export interface AiringEntryLike {
  anilistId: number;
  title: string;
  episode: number;
  airingAt: number; // unix seconds
}

/** "2d 4h" / "5h 12m" / "42m"; null once the episode has aired. */
export function formatCountdown(airingAt: number, nowSec: number): string | null {
  const diffSec = airingAt - nowSec;
  if (diffSec <= 0) return null;
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${Math.max(1, mins)}m`;
}

/** Soonest-first, past episodes dropped, capped. Server fetches extra
 *  entries so the client can backfill as episodes air and drop off. */
export function visibleAiring<T extends AiringEntryLike>(
  entries: T[], nowSec: number, limit = 6,
): T[] {
  return entries
    .filter((e) => e.airingAt > nowSec)
    .sort((a, b) => a.airingAt - b.airingAt)
    .slice(0, limit);
}

/** All episode 1 = premieres; any later episode = next episodes. */
export function airingHeading(entries: AiringEntryLike[]): string {
  return entries.length > 0 && entries.every((e) => e.episode === 1)
    ? "Premiering soon"
    : "Airing next";
}
