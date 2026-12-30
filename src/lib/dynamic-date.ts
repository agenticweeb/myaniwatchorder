// AniList seasons: WINTER = Dec-Feb (December belongs to next year's
// winter), SPRING = Mar-May, SUMMER = Jun-Aug, FALL = Sep-Nov.
// Inlined season math so node tests import this file without path aliases.
const SEASONS = ["WINTER", "SPRING", "SUMMER", "FALL"] as const;
type Season = (typeof SEASONS)[number];

function getCurrentSeason(now = new Date()): { season: Season; seasonYear: number } {
  const month = now.getUTCMonth();
  return {
    season: SEASONS[Math.floor(((month + 1) % 12) / 3)],
    seasonYear: month === 11 ? now.getUTCFullYear() + 1 : now.getUTCFullYear(),
  };
}

/** Years that roll over on their own — nothing user-facing hardcodes a year.
 *  December shows current + next (next season chart already filling);
 *  January shows previous + current (last year just closed). */
export function chartYears(now = new Date()): number[] {
  const y = now.getUTCFullYear(); const m = now.getUTCMonth();
  if (m === 11) return [y, y + 1];
  if (m === 0) return [y - 1, y];
  return [y];
}

/** Primary chart year lags the calendar until February: in January the
 *  new year has days of data and thin scores, so "best of" still means
 *  the year that just closed. From Feb 1 the new year takes over. */
export function issueNumber(now = new Date()): number {
  const day = Math.floor(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) / 86400000);
  return (day % 900) + 100;
}
export function primaryChartYear(now = new Date()): number {
  return now.getUTCMonth() === 0 ? now.getUTCFullYear() - 1 : now.getUTCFullYear();
}

/** Plain calendar year for titles that mean "this year", not chart data. */
export function calendarYear(now = new Date()): number {
  return now.getUTCFullYear();
}

// AniList season start: Winter begins Dec 1 of the previous calendar year.
function seasonStart(season: Season, seasonYear: number): Date {
  switch (season) {
    case "WINTER": return new Date(Date.UTC(seasonYear - 1, 11, 1));
    case "SPRING": return new Date(Date.UTC(seasonYear, 2, 1));
    case "SUMMER": return new Date(Date.UTC(seasonYear, 5, 1));
    case "FALL": return new Date(Date.UTC(seasonYear, 8, 1));
  }
}
function nextSeason(season: Season, seasonYear: number): { season: Season; seasonYear: number } {
  const idx = SEASONS.indexOf(season);
  return idx === 3
    ? { season: "WINTER", seasonYear: seasonYear + 1 }
    : { season: SEASONS[idx + 1], seasonYear };
}
const labelOf = (season: Season) => season.charAt(0) + season.slice(1).toLowerCase();

/** Current AniList season with honest wording data: in December Winter is
 *  already running (started Dec 1), so countdowns point at Spring, never
 *  at a January "Winter start" that does not exist. */
export function currentSeasonInfo(now = new Date()) {
  const { season, seasonYear } = getCurrentSeason(now);
  const label = labelOf(season);
  const start = seasonStart(season, seasonYear);
  const next = nextSeason(season, seasonYear);
  const nextStart = seasonStart(next.season, next.seasonYear);
  const days = (d: Date) => Math.ceil((d.getTime() - now.getTime()) / 86400000);
  return {
    season, seasonYear, label,
    slug: `${label.toLowerCase()}-${seasonYear}`,
    start,
    isRunning: now.getTime() >= start.getTime(),
    daysToStart: days(start),
    nextSeason: next.season,
    nextSeasonYear: next.seasonYear,
    nextLabel: labelOf(next.season),
    nextSlug: `${labelOf(next.season).toLowerCase()}-${next.seasonYear}`,
    daysToNext: days(nextStart),
  };
}
