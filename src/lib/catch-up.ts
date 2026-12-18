/**
 * Catch-Up Bridge math: "Where did you drop off?" → minimum-canon path
 * from the stopping point to the latest entry. Pure helpers (no DOM) so
 * they unit-test in Node.
 *
 * Honesty rules: episode/duration numbers come from the entries passed in;
 * missing durations assume 24m and are counted in assumedDurationEntries.
 * Hours are exact minutes ÷ 60, shown to one decimal — never inflated.
 */

export interface CatchUpRange {
  start: number;
  end: number;
  /** InnerOrder range type, e.g. "canon" | "pure_filler" | "recap". */
  type: string;
}

export interface CatchUpEntry {
  id: string;
  title: string;
  format?: string;
  episodeCount?: number;
  durationMinutes?: number;
  tier?: string;
  isFiller?: boolean;
  innerOrder?: {
    totalEpisodes: number;
    canonEpisodes: number;
    fillerEpisodes: number;
    ranges?: CatchUpRange[];
  };
}

export interface CatchUpOptions {
  /** Index of the last entry the user watched; -1 = haven't started. */
  lastWatchedIndex: number;
  /**
   * Episodes already watched inside that entry (long-runner drop-off).
   * Omit/0 = the entry is fully watched. Ignored when lastWatchedIndex < 0.
   */
  lastWatchedEpisode?: number;
  /** Skip filler episodes and skip/optional-tier entries. */
  skipFiller: boolean;
}

export interface CatchUpPlanEntry {
  id: string;
  title: string;
  tier: string;
  /** Episodes left in this entry before any skipping. */
  episodesLeft: number;
  canonEpisodes: number;
  fillerEpisodes: number;
  /** Episodes the plan actually asks the user to watch. */
  episodesToWatch: number;
  minutesToWatch: number;
  /** True when the whole entry is skipped by the skip-filler toggle. */
  skipped: boolean;
}

export interface CatchUpResult {
  caughtUp: boolean;
  plan: CatchUpPlanEntry[];
  /** Entries with at least one episode to watch. */
  entriesLeft: number;
  canonEpisodesLeft: number;
  /** Filler/optional episodes the plan skips (0 when toggle is off). */
  fillerSkipped: number;
  /** Filler episodes included in the plan (toggle off). */
  fillerIncluded: number;
  episodesToWatch: number;
  totalMinutes: number;
  /** totalMinutes ÷ 60, one decimal. */
  totalHours: number;
  assumedDurationEntries: number;
}

const ASSUMED_EPISODE_MINUTES = 24;
const FILLER_RANGE_TYPES = new Set(["pure_filler", "recap"]);

function entryEpisodes(entry: CatchUpEntry): number {
  if (entry.innerOrder && entry.innerOrder.totalEpisodes > 0) {
    return Math.floor(entry.innerOrder.totalEpisodes);
  }
  return typeof entry.episodeCount === "number" && entry.episodeCount > 0
    ? Math.floor(entry.episodeCount)
    : 1;
}

function isSkippableEntry(entry: CatchUpEntry): boolean {
  return entry.isFiller === true || entry.tier === "skip" || entry.tier === "optional";
}

/**
 * Canon/filler split for the episodes after `watchedThrough` (0 = whole
 * entry). Uses innerOrder ranges when present so a mid-arc drop-off is
 * counted episode-accurately; otherwise falls back to entry-level totals.
 */
function splitRemaining(
  entry: CatchUpEntry,
  watchedThrough: number,
): { episodesLeft: number; canon: number; filler: number } {
  const total = entryEpisodes(entry);
  const episodesLeft = Math.max(0, total - watchedThrough);
  if (episodesLeft === 0) return { episodesLeft: 0, canon: 0, filler: 0 };

  const ranges = entry.innerOrder?.ranges;
  if (ranges && ranges.length > 0) {
    let canon = 0;
    let filler = 0;
    for (const range of ranges) {
      const start = Math.max(range.start, watchedThrough + 1);
      const end = Math.min(range.end, total);
      if (end < start) continue;
      const count = end - start + 1;
      if (FILLER_RANGE_TYPES.has(range.type)) filler += count;
      else canon += count;
    }
    // Ranges may not tile the whole entry; unaccounted episodes are canon
    // (never silently dropped from the plan).
    const unaccounted = episodesLeft - canon - filler;
    if (unaccounted > 0) canon += unaccounted;
    return { episodesLeft, canon, filler };
  }

  if (entry.innerOrder && watchedThrough === 0) {
    const filler = Math.min(episodesLeft, Math.max(0, entry.innerOrder.fillerEpisodes));
    return { episodesLeft, canon: episodesLeft - filler, filler };
  }
  if (isSkippableEntry(entry)) {
    return { episodesLeft, canon: 0, filler: episodesLeft };
  }
  return { episodesLeft, canon: episodesLeft, filler: 0 };
}

export function computeCatchUp(
  entries: CatchUpEntry[],
  options: CatchUpOptions,
): CatchUpResult {
  const lastIndex = Math.min(
    Math.max(-1, Math.floor(options.lastWatchedIndex)),
    entries.length - 1,
  );
  const plan: CatchUpPlanEntry[] = [];
  let assumedDurationEntries = 0;

  for (let i = 0; i < entries.length; i++) {
    if (i < lastIndex) continue;
    const entry = entries[i];
    let watchedThrough = 0;
    if (i === lastIndex) {
      const ep = options.lastWatchedEpisode;
      if (typeof ep !== "number" || !Number.isFinite(ep) || ep <= 0) continue;
      watchedThrough = Math.min(Math.floor(ep), entryEpisodes(entry));
      if (watchedThrough >= entryEpisodes(entry)) continue;
    }
    const { episodesLeft, canon, filler } = splitRemaining(entry, watchedThrough);
    if (episodesLeft === 0) continue;

    const knownDuration =
      typeof entry.durationMinutes === "number" && entry.durationMinutes > 0;
    if (!knownDuration) assumedDurationEntries += 1;
    const perEpisode = knownDuration
      ? (entry.durationMinutes as number)
      : ASSUMED_EPISODE_MINUTES;

    const wholeEntrySkipped = options.skipFiller && isSkippableEntry(entry) && !entry.innerOrder;
    const episodesToWatch = wholeEntrySkipped
      ? 0
      : options.skipFiller
        ? canon
        : episodesLeft;

    plan.push({
      id: entry.id,
      title: entry.title,
      tier: entry.tier ?? "essential",
      episodesLeft,
      canonEpisodes: canon,
      fillerEpisodes: filler,
      episodesToWatch,
      minutesToWatch: episodesToWatch * perEpisode,
      skipped: episodesToWatch === 0,
    });
  }

  const episodesToWatch = plan.reduce((sum, p) => sum + p.episodesToWatch, 0);
  const totalMinutes = plan.reduce((sum, p) => sum + p.minutesToWatch, 0);
  return {
    caughtUp: episodesToWatch === 0,
    plan,
    entriesLeft: plan.filter((p) => p.episodesToWatch > 0).length,
    canonEpisodesLeft: plan.reduce(
      (sum, p) => sum + (options.skipFiller || !p.skipped ? p.canonEpisodes : 0),
      0,
    ),
    fillerSkipped: options.skipFiller
      ? plan.reduce((sum, p) => sum + p.fillerEpisodes, 0)
      : 0,
    fillerIncluded: options.skipFiller
      ? 0
      : plan.reduce((sum, p) => sum + p.fillerEpisodes, 0),
    episodesToWatch,
    totalMinutes,
    totalHours: Math.round((totalMinutes / 60) * 10) / 10,
    assumedDurationEntries,
  };
}

/** Days needed at a pace, and the finish date from a start date. */
export function catchUpFinishDate(
  episodesToWatch: number,
  episodesPerDay: number,
  from: Date,
): { days: number; finish: Date } | null {
  if (episodesToWatch <= 0) return { days: 0, finish: new Date(from) };
  if (!Number.isFinite(episodesPerDay) || episodesPerDay <= 0) return null;
  const days = Math.ceil(episodesToWatch / episodesPerDay);
  const finish = new Date(from);
  finish.setDate(finish.getDate() + days - 1);
  return { days, finish };
}

/**
 * Validated `?cu=` param: "<lastWatchedIndex>.<lastWatchedEpisode>.<skip>".
 * Returns null for anything malformed or out of range.
 */
export function encodeCatchUpParam(options: CatchUpOptions): string {
  const ep =
    typeof options.lastWatchedEpisode === "number" && options.lastWatchedEpisode > 0
      ? Math.floor(options.lastWatchedEpisode)
      : 0;
  return `${Math.floor(options.lastWatchedIndex)}.${ep}.${options.skipFiller ? 1 : 0}`;
}

export function decodeCatchUpParam(
  param: string | null | undefined,
  entryCount: number,
): CatchUpOptions | null {
  if (!param || param.length > 24) return null;
  const match = /^(-?\d+)\.(\d+)\.([01])$/.exec(param);
  if (!match) return null;
  const lastWatchedIndex = Number(match[1]);
  const lastWatchedEpisode = Number(match[2]);
  if (lastWatchedIndex < -1 || lastWatchedIndex >= entryCount) return null;
  if (lastWatchedEpisode > 100000) return null;
  return {
    lastWatchedIndex,
    lastWatchedEpisode: lastWatchedEpisode > 0 ? lastWatchedEpisode : undefined,
    skipFiller: match[3] === "1",
  };
}

function escapeCell(text: string): string {
  return text.replace(/\|/g, "/").replace(/\r?\n/g, " ").trim();
}

/** Reddit-ready catch-up plan. Answers by itself; one attribution link. */
export function buildCatchUpRedditMarkdown(
  franchise: string,
  result: CatchUpResult,
  options: { url: string; droppedAt?: string; skipFiller: boolean },
): string {
  const lines: string[] = [`### ${franchise} Catch-Up Plan`, ""];
  if (result.caughtUp) {
    lines.push(
      options.droppedAt
        ? `You dropped off at ${options.droppedAt} — and that's everything. You're already caught up; nothing canon is left.`
        : "You're already caught up — nothing canon is left to watch.",
      "",
    );
  } else {
    lines.push(
      `${options.droppedAt ? `Picking up after ${options.droppedAt}: ` : ""}` +
        `${result.entriesLeft} ${result.entriesLeft === 1 ? "entry" : "entries"}, ` +
        `${result.episodesToWatch} episodes, about ${result.totalHours} hours` +
        (options.skipFiller && result.fillerSkipped > 0
          ? ` (skipping ${result.fillerSkipped} filler/optional episodes).`
          : "."),
      "",
      "| # | Title | Eps to watch | Tier |",
      "|---|---|---|---|",
    );
    let n = 0;
    for (const entry of result.plan) {
      if (entry.episodesToWatch === 0) continue;
      n += 1;
      lines.push(
        `| ${n} | ${escapeCell(entry.title)} | ${entry.episodesToWatch} | ${escapeCell(entry.tier)} |`,
      );
    }
    lines.push("");
  }
  lines.push(
    `Full guide with filler ranges and progress tracking: [MyAniWatchOrder](${options.url})`,
    "Watch-order guides & filler lists only — no video streams.",
  );
  return lines.join("\n");
}
