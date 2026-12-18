/**
 * Reddit/Discord markdown export for a watch-order path.
 *
 * Rules this builder enforces (see docs/RESEARCH_DOSSIER.md §2):
 * - The comment answers the question by itself; the link is one attribution
 *   line at the end, full URL, no shortener.
 * - No silent truncation: if the table must be shortened to fit Reddit's
 *   comment length, an explicit "+N more entries" line says so.
 * - Notes that go beyond episode-1 setup are wrapped in Reddit spoiler
 *   syntax with the source named first: `[Show] >!note!<`.
 * - Tier labels are human-readable, not raw enum values.
 */

export interface RedditMarkdownEntry {
  title: string;
  format?: string;
  episodeCount?: number;
  tier?: string;
  /** Optional note; treated as beyond-setup and spoiler-wrapped. */
  note?: string;
}

export interface RedditMarkdownOptions {
  franchise: string;
  pathName?: string;
  /** Full canonical URL of the guide. */
  url: string;
  /** Route-debate line, e.g. Zero-first vs UBW-first. Auto-derived if omitted. */
  debateLine?: string;
  /** Character budget for the whole comment (Reddit limit is 10,000). */
  maxChars?: number;
}

const TIER_LABELS: Record<string, string> = {
  essential: "Essential",
  recommended: "Recommended",
  optional: "Optional",
  skip: "Skip",
};

const DEBATE_LINES: Array<{ match: RegExp; line: string }> = [
  {
    match: /fate/i,
    line: "Route note: Fate/Zero is a prequel that reveals things the stay night routes save for later — this list watches it after Unlimited Blade Works and Heaven's Feel to preserve those reveals. Zero-first is the other camp; it trades reveals for chronology.",
  },
  {
    match: /monogatari/i,
    line: "Route note: this follows light-novel order (Kizumonogatari right after Bakemonogatari, Hanamonogatari inside Second Season). Release order is the other camp; strict chronology is a rewatch order, not a first watch.",
  },
  {
    match: /gundam/i,
    line: "Route note: 0079 TV (or the movie trilogy instead — not both), Zeta TV not the A New Translation compilation films, then ZZ and Char's Counterattack. The Origin is a later prequel: watch it after, never first. Alternate-universe series stand alone.",
  },
  {
    match: /steins/i,
    line: "Route note: original series first, then the OVA and movie, then episode 23β into Steins;Gate 0. The split route (pausing the original at episode 22) is the other camp and trades pacing for chronology.",
  },
  {
    match: /evangelion/i,
    line: "Route note: TV series including episodes 25-26, then End of Evangelion — both endings are essential and concurrent, neither replaces the other. Death & Rebirth is a recap (skip). The Rebuild films are a separate continuity, watched after.",
  },
  {
    match: /attack on titan|shingeki/i,
    line: "Route note: release order, seasons straight through to the Final Chapters specials. Recap movies are skip-tier; OVAs are optional side stories placed after their seasons to stay spoiler-safe.",
  },
  {
    match: /haruhi/i,
    line: "Route note: broadcast order jumps around in time on purpose; chronological order is the other camp and flattens some reveals.",
  },
];

function escapeCell(text: string): string {
  return text.replace(/\|/g, "/").replace(/\r?\n/g, " ").trim();
}

export function tierLabel(tier: string | undefined): string {
  if (!tier) return "—";
  return TIER_LABELS[tier.toLowerCase()] ?? tier;
}

export function debateLineFor(franchise: string): string | undefined {
  return DEBATE_LINES.find((d) => d.match.test(franchise))?.line;
}

export function buildRedditMarkdown(
  entries: RedditMarkdownEntry[],
  options: RedditMarkdownOptions,
): string {
  const maxChars = options.maxChars ?? 9500;
  const debateLine = options.debateLine ?? debateLineFor(options.franchise);
  const hasNotes = entries.some((e) => e.note?.trim());

  const header = [
    `### ${options.franchise} Watch Order (${options.pathName || "Recommended"})`,
    "",
    ...(debateLine ? [debateLine, ""] : []),
    hasNotes
      ? "| # | Title | Format | Eps | Tier | Notes |"
      : "| # | Title | Format | Eps | Tier |",
    hasNotes ? "|---|---|---|---|---|---|" : "|---|---|---|---|---|",
  ];
  const footer = [
    "",
    `Full guide with filler ranges and progress tracking: [MyAniWatchOrder](${options.url})`,
    "Watch-order guides & filler lists only — no video streams.",
  ];

  const rowFor = (entry: RedditMarkdownEntry, index: number): string => {
    const base = `| ${index + 1} | ${escapeCell(entry.title)} | ${escapeCell(entry.format || "TV")} | ${entry.episodeCount || 1} | ${tierLabel(entry.tier)} |`;
    if (!hasNotes) return base;
    const note = entry.note?.trim()
      ? `[${escapeCell(options.franchise)}] >!${escapeCell(entry.note).slice(0, 180)}!<`
      : "—";
    return `${base} ${note} |`;
  };

  const rows: string[] = [];
  let used = [...header, ...footer].join("\n").length;
  let omitted = 0;
  for (let i = 0; i < entries.length; i++) {
    const row = rowFor(entries[i], i);
    // Reserve room for the "+N more" line if we have to stop early.
    if (used + row.length + 1 > maxChars - 80 && rows.length > 0) {
      omitted = entries.length - i;
      break;
    }
    rows.push(row);
    used += row.length + 1;
  }

  const lines = [...header, ...rows];
  if (omitted > 0) {
    lines.push(
      "",
      `+${omitted} more ${omitted === 1 ? "entry" : "entries"} in the full guide (table shortened to fit a comment).`,
    );
  }
  lines.push(...footer);
  return lines.join("\n");
}
