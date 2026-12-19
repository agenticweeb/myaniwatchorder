/**
 * Pure Vibe Search ranking/filtering (Batch 6).
 *
 * Before: score = AniList average + flat genre bonuses, rounded before
 * sorting — so the highest-rated sequel in the pool won almost every
 * prompt (Gintama Season 3 for "sci-fi from the 2010s", Fruits Basket
 * The Final Season for "funny school romance").
 *
 * Now: relevance first (matched genres/tags weighted by AniList tag
 * rank, genre specificity), quality/popularity as tiebreakers, and a
 * soft sequel demotion for discovery prompts.
 */
import type { VibeConstraints } from "./parser.ts";

export type VibeMedia = {
  id: number;
  idMal?: number;
  title?: { english?: string; romaji?: string; native?: string };
  format?: string;
  episodes?: number | null;
  duration?: number | null;
  averageScore?: number | null;
  popularity?: number | null;
  description?: string | null;
  genres?: string[];
  tags?: { name: string; rank?: number }[];
  startDate?: { year?: number | null };
  coverImage?: { large?: string; medium?: string };
  recommendations?: { nodes?: { mediaRecommendation?: VibeMedia }[] };
};

export function titleOf(media: VibeMedia): string {
  return media.title?.english || media.title?.romaji || media.title?.native || "Untitled";
}

const SEQUEL_TITLE_RE =
  /\b(?:season\s*[2-9]\b|season\s*(?:ii|iii|iv)\b|[2-9](?:nd|rd|th)\s+season|final\s+season|part\s*[2-9]\b|cour\s*[2-9]\b|second\s+season|third\s+season)\b/i;

/** Title looks like a sequel season/part rather than an entry point. */
export function isSequelTitle(title: string): boolean {
  return SEQUEL_TITLE_RE.test(title);
}

export type RankContext = {
  constraints: VibeConstraints;
  reference?: VibeMedia;
  /** Reference-based prompts keep sequels eligible (user asked "like X"). */
  isReferenceQuery: boolean;
};

function tagRankMap(media: VibeMedia): Map<string, number> {
  return new Map((media.tags || []).map((t) => [t.name, t.rank || 0]));
}

/** Hard filters: exclusions and numeric bounds. Genre/tag presence is
 *  required only when the pool was not already narrowed by AniList —
 *  callers pass `requireMatch` accordingly via filterCandidates. */
export function passesHardFilters(
  candidate: VibeMedia,
  ctx: RankContext,
  requireGenreMatch: boolean,
  requireTagMatch: boolean
): boolean {
  const c = ctx.constraints;
  const genres = new Set(candidate.genres || []);
  const tags = new Set((candidate.tags || []).map((t) => t.name));

  if (ctx.reference && candidate.id === ctx.reference.id) return false;
  if (c.excludedGenres.some((g) => genres.has(g))) return false;
  if (c.excludedTags.some((t) => tags.has(t))) return false;
  if (requireGenreMatch && c.genres.length && !c.genres.some((g) => genres.has(g))) return false;
  if (requireTagMatch && c.tags.length && !c.tags.some((t) => tags.has(t))) return false;
  if (c.maxEpisodes && (!candidate.episodes || candidate.episodes > c.maxEpisodes)) return false;
  if (c.minEpisodes && (!candidate.episodes || candidate.episodes < c.minEpisodes)) return false;
  const refEps = ctx.reference?.episodes || undefined;
  if (c.shorterThanReference && refEps && (!candidate.episodes || candidate.episodes >= refEps)) return false;
  if (c.longerThanReference && refEps && (!candidate.episodes || candidate.episodes <= refEps)) return false;
  if (c.minScore && (candidate.averageScore || 0) / 10 < c.minScore) return false;
  if (
    c.yearRange &&
    candidate.startDate?.year &&
    (candidate.startDate.year < c.yearRange.startYear || candidate.startDate.year > c.yearRange.endYear)
  ) {
    return false;
  }
  if (c.formats?.length && candidate.format && !c.formats.includes(candidate.format)) return false;
  return true;
}

export function scoreCandidate(candidate: VibeMedia, ctx: RankContext): number {
  const c = ctx.constraints;
  const genres = new Set(candidate.genres || []);
  const ranks = tagRankMap(candidate);

  const matchedGenres = c.genres.filter((g) => genres.has(g));
  const matchedTags = c.tags.filter((t) => ranks.has(t));

  let score = 0;
  // Relevance: coverage of what was asked, weighted by tag prominence.
  score += matchedGenres.length * 3;
  if (c.genres.length) score += (matchedGenres.length / c.genres.length) * 2;
  for (const t of matchedTags) score += 2 + (ranks.get(t) || 0) / 50;
  // Specificity: a show that is *mostly* what was asked beats a kitchen-sink
  // title that merely contains the genre (Gintama is Action/Comedy/Sci-Fi).
  const unmatchedGenres = [...genres].filter((g) => !c.genres.includes(g)).length;
  if (c.genres.length) score -= unmatchedGenres * 0.35;

  // Reference similarity: shared genres + prominent shared tags.
  if (ctx.reference) {
    const refGenres = new Set(ctx.reference.genres || []);
    const refTags = (ctx.reference.tags || []).filter((t) => (t.rank || 0) >= 50);
    score += [...refGenres].filter((g) => genres.has(g)).length * 1.5;
    for (const t of refTags) {
      if (ranks.has(t.name)) score += 0.5 + Math.min(ranks.get(t.name) || 0, t.rank || 0) / 100;
    }
  }

  // Quality + popularity as tiebreakers, not the main signal.
  score += ((candidate.averageScore || 0) / 10) * 0.8;
  score += Math.log10((candidate.popularity || 0) + 1) * 0.5;
  if (c.hiddenGem) score -= Math.log10((candidate.popularity || 0) + 1) * 0.9;

  // Discovery should surface entry points, not season 3.
  if (!ctx.isReferenceQuery && isSequelTitle(titleOf(candidate))) score -= 6;
  // Movies only win when asked for; "shorter" shouldn't mean a film by default.
  if (!c.formats?.includes("MOVIE") && candidate.format === "MOVIE") score -= 1.5;

  return score;
}

export function explainCandidate(candidate: VibeMedia, ctx: RankContext): string[] {
  const c = ctx.constraints;
  const genres = new Set(candidate.genres || []);
  const ranks = tagRankMap(candidate);
  const reasons: string[] = [];

  if (ctx.reference) {
    const shared = (ctx.reference.genres || []).filter((g) => genres.has(g));
    reasons.push(
      shared.length
        ? `Similar to ${titleOf(ctx.reference)} · shares ${shared.join(", ")}`
        : `Recommended alongside ${titleOf(ctx.reference)}`
    );
    const refEps = ctx.reference.episodes;
    if (refEps && candidate.episodes && candidate.episodes < refEps) {
      reasons.push(`${candidate.episodes} eps vs ${refEps} for ${titleOf(ctx.reference)}`);
    }
  }
  for (const g of c.genres) if (genres.has(g)) reasons.push(`${g} genre`);
  for (const t of c.tags) {
    if (ranks.has(t)) reasons.push(`${t} tag (${ranks.get(t)}% match)`);
  }
  if (c.yearRange && candidate.startDate?.year) reasons.push(`From ${candidate.startDate.year}`);
  if (candidate.episodes && (c.maxEpisodes || c.minEpisodes)) {
    reasons.push(`${candidate.episodes} episodes`);
  }
  if ((candidate.averageScore || 0) >= 75) {
    reasons.push(`${((candidate.averageScore || 0) / 10).toFixed(1)}★ on AniList`);
  }
  return [...new Set(reasons)].slice(0, 4);
}

export type RankedCandidate = {
  media: VibeMedia;
  score: number;
  reasons: string[];
};

/** Dedupe, hard-filter, score (unrounded), sort. Sequel demotion is soft:
 *  sequels sink but still appear if the pool is small. */
export function rankCandidates(
  candidates: VibeMedia[],
  ctx: RankContext,
  opts: { requireGenreMatch?: boolean; requireTagMatch?: boolean; limit?: number } = {}
): RankedCandidate[] {
  const seen = new Set<number>();
  const unique = candidates.filter((m) => {
    if (seen.has(m.id)) return false;
    seen.add(m.id);
    return true;
  });
  return unique
    .filter((m) =>
      passesHardFilters(m, ctx, opts.requireGenreMatch ?? true, opts.requireTagMatch ?? true)
    )
    .map((media) => ({
      media,
      score: scoreCandidate(media, ctx),
      reasons: explainCandidate(media, ctx),
    }))
    .sort((a, b) => b.score - a.score || (b.media.averageScore || 0) - (a.media.averageScore || 0))
    .slice(0, opts.limit ?? 12);
}

export type RelaxationStep = {
  label: string;
  constraints: VibeConstraints;
};

/**
 * Stepwise relaxation when a prompt is over-constrained: drop tags first
 * (most specific), then year, then score floor, then episode bounds.
 * Exclusions are never relaxed — "without harem" stays honored.
 */
export function relaxationSteps(c: VibeConstraints): RelaxationStep[] {
  const steps: RelaxationStep[] = [{ label: "exact", constraints: c }];
  let current = c;
  if (current.tags.length) {
    current = { ...current, tags: [] };
    steps.push({ label: "dropped tag filters", constraints: current });
  }
  if (current.yearRange) {
    current = { ...current, yearRange: undefined };
    steps.push({ label: "dropped year range", constraints: current });
  }
  if (current.minScore) {
    current = { ...current, minScore: undefined };
    steps.push({ label: "dropped score floor", constraints: current });
  }
  if (current.maxEpisodes || current.minEpisodes) {
    current = { ...current, maxEpisodes: undefined, minEpisodes: undefined };
    steps.push({ label: "dropped episode bounds", constraints: current });
  }
  if (current.genres.length > 1) {
    current = { ...current, genres: current.genres.slice(0, 1) };
    steps.push({ label: "kept primary genre only", constraints: current });
  }
  return steps;
}
