/** Pure Jikan truncation/label logic, separated for unit tests. */

export const MAX_JIKAN_PAGES = 4; // up to ~400 episodes, bounded for latency
export const MAX_JIKAN_ENTRIES_PER_ORDER = 2;

/** Truncation decision: page cap hit with more pages, or mid-fetch error. */
export function isJikanTruncated(input: {
  pagesFetched: number;
  hasNextPage: boolean;
  hadError: boolean;
  episodesFetched: number;
}): boolean {
  if (input.episodesFetched === 0) return false;
  if (input.hadError) return true;
  return input.pagesFetched >= MAX_JIKAN_PAGES && input.hasNextPage;
}

/** Honest label for filler counts; partial data never reads as a total. */
export function buildFillerLabel(inner: {
  fillerEpisodes: number;
  totalEpisodes: number;
  truncated?: boolean;
}): string {
  if (inner.truncated) {
    return `MAL/Jikan reports ${inner.fillerEpisodes} filler/recap episodes in the first ${inner.totalEpisodes} episodes checked (partial data — this series runs longer than the lookup cap) — expand the arc map below to skip them.`;
  }
  return `MAL/Jikan reports ${inner.fillerEpisodes} filler/recap episodes out of ${inner.totalEpisodes} — expand the arc map below to skip them.`;
}
