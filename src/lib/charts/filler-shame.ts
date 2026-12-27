/**
 * Filler Hall of Shame: filler math computed from the curated arc maps.
 * No fetched data, no invented numbers. A franchise is "verified" only
 * when its map carries fillerVerifiedThrough (checked against a source,
 * see the map file header); every other row is a curated-map estimate
 * and is labelled as such. Zero-filler maps without verification are
 * never ranked as 0% — they sit in a separate unverified section.
 */
import { onePieceArcMap } from "../../data/arc-maps/one-piece.ts";
import { narutoArcMap } from "../../data/arc-maps/naruto.ts";
import { shippudenArcMap } from "../../data/arc-maps/naruto-shippuden.ts";
import { bleachArcMap } from "../../data/arc-maps/bleach.ts";
import { dragonBallArcMap } from "../../data/arc-maps/dragon-ball.ts";
import { dragonBallZArcMap } from "../../data/arc-maps/dragon-ball-z.ts";
import { dragonBallGTArcMap } from "../../data/arc-maps/dragon-ball-gt.ts";
import { dragonBallSuperArcMap } from "../../data/arc-maps/dragon-ball-super.ts";
import { gintamaArcMap } from "../../data/arc-maps/gintama.ts";
import { gintamaPrimeArcMap } from "../../data/arc-maps/gintama-prime.ts";
import { gintamaDegreesArcMap } from "../../data/arc-maps/gintama-degrees.ts";
import { fairyTailArcMap } from "../../data/arc-maps/fairy-tail.ts";
import { detectiveConanArcMap } from "../../data/arc-maps/detective-conan.ts";
import { FILLER_LISTS } from "../seo/filler-lists.ts";
import { SEO_FRANCHISES } from "../seo/franchises.ts";
import type { ArcEpisodeRange, FranchiseArcMap } from "@/types/arc-map";

export const FILLER_SHAME_REGISTRY: FranchiseArcMap[] = [
  onePieceArcMap,
  narutoArcMap,
  shippudenArcMap,
  bleachArcMap,
  dragonBallArcMap,
  dragonBallZArcMap,
  dragonBallGTArcMap,
  dragonBallSuperArcMap,
  gintamaArcMap,
  gintamaPrimeArcMap,
  gintamaDegreesArcMap,
  fairyTailArcMap,
  detectiveConanArcMap,
];

export interface FillerShameRow {
  rootAnilistId: number;
  franchiseName: string;
  /** /filler-list/[slug] slug when one exists, else null. */
  fillerListSlug: string | null;
  totalEps: number;
  /** Skippable arc episodes + fillerRanges, overlaps deduped. */
  fillerEps: number;
  /** Filler the map still tells you to watch (e.g. One Piece G-8). */
  recommendedEps: number;
  fillerPct: number;
  /** fillerEps at 24 min/ep, floored to 1 decimal. */
  hoursSaved: number;
  verified: boolean;
  verifiedThrough: number | null;
  updatedAt: string;
  /** AniList CDN cover from franchises.ts when present, else null. */
  coverImage: string | null;
}

/** Union size of episode ranges, per mediaId, clipped to `cap`. */
function unionCount(ranges: ArcEpisodeRange[], cap: number): number {
  const byMedia = new Map<number, [number, number][]>();
  for (const r of ranges) {
    const end = Math.min(r.endEpisode, cap);
    if (!Number.isFinite(end) || end < r.startEpisode) continue;
    const list = byMedia.get(r.mediaId) ?? [];
    list.push([r.startEpisode, end]);
    byMedia.set(r.mediaId, list);
  }
  let total = 0;
  for (const intervals of byMedia.values()) {
    intervals.sort((a, b) => a[0] - b[0]);
    let [start, end] = intervals[0];
    for (const [s, e] of intervals.slice(1)) {
      if (s <= end + 1) end = Math.max(end, e);
      else {
        total += end - start + 1;
        [start, end] = [s, e];
      }
    }
    total += end - start + 1;
  }
  return total;
}

/**
 * Pure compute for one arc map. Airing tails use endEpisode: Infinity;
 * totals clip at fillerVerifiedThrough when present (the span whose
 * filler status was actually checked), else at the largest finite end.
 */
export function computeFillerShame(map: FranchiseArcMap): FillerShameRow {
  const allRanges = map.arcs.flatMap((a) => a.ranges);
  const finiteEnds = allRanges
    .map((r) => r.endEpisode)
    .filter((e) => Number.isFinite(e));
  const cap = map.fillerVerifiedThrough ?? Math.max(0, ...finiteEnds);

  const totalEps = unionCount(allRanges, cap);
  const skippable = map.arcs
    .filter((a) => a.importance === "skippable")
    .flatMap((a) => a.ranges);
  // fillerRanges overlap the tiling arcs (Conan), so union dedupes them
  // against skippable ranges instead of double counting.
  const fillerEps = unionCount([...skippable, ...(map.fillerRanges ?? [])], cap);
  const recommendedEps = unionCount(
    map.arcs.filter((a) => a.importance === "recommended").flatMap((a) => a.ranges),
    cap
  );

  return {
    rootAnilistId: map.rootAnilistId,
    franchiseName: map.franchiseName,
    fillerListSlug:
      FILLER_LISTS.find((f) => f.arcMap.rootAnilistId === map.rootAnilistId)?.slug ??
      null,
    totalEps,
    fillerEps,
    recommendedEps,
    fillerPct: totalEps > 0 ? Math.round((fillerEps / totalEps) * 1000) / 10 : 0,
    hoursSaved: Math.floor(((fillerEps * 24) / 60) * 10) / 10,
    verified: map.fillerVerifiedThrough != null,
    verifiedThrough: map.fillerVerifiedThrough ?? null,
    updatedAt: map.updatedAt,
    coverImage:
      SEO_FRANCHISES.find((f) => f.anilistId === map.rootAnilistId)?.coverImage ??
      null,
  };
}

export interface FillerShameTable {
  /** fillerEps > 0, fillerPct desc. */
  ranked: FillerShameRow[];
  /** Zero filler in the map but never source-verified. Not ranked. */
  zeroFillerUnverified: FillerShameRow[];
}

export function buildFillerShameTable(
  registry: FranchiseArcMap[] = FILLER_SHAME_REGISTRY
): FillerShameTable {
  const rows = registry.map(computeFillerShame);
  return {
    ranked: rows
      .filter((r) => r.fillerEps > 0)
      .sort((a, b) => b.fillerPct - a.fillerPct || b.fillerEps - a.fillerEps),
    zeroFillerUnverified: rows.filter((r) => r.fillerEps === 0),
  };
}

/** URL slug for share cards: filler-list slug when present. */
export function fillerShameSlug(row: FillerShameRow): string {
  return (
    row.fillerListSlug ??
    row.franchiseName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
  );
}

export interface ArcShameRow {
  franchiseName: string;
  arcName: string;
  eps: number;
  /** Share of the franchise's mapped episode span, 1 decimal. */
  pctOfSeries: number;
  hours: number;
  verified: boolean;
  fillerListSlug: string | null;
}

function cleanArcName(name: string): string {
  return name.replace(/\s*\((?:filler|Filler)[^)]*\)\s*$/i, "").trim();
}

/**
 * Longest mapped skippable filler blocks across all arc maps.
 * Honesty note: some maps lump several filler arcs into one mapped
 * block (e.g. Shippuden's war-era blocks), so rows are "mapped
 * blocks", not guaranteed single story arcs. Conan's filler is
 * scattered single episodes (fillerRanges), so it has no block row.
 */
export function buildArcShame(
  registry: FranchiseArcMap[] = FILLER_SHAME_REGISTRY,
  limit = 10
): ArcShameRow[] {
  const rows: ArcShameRow[] = [];
  for (const map of registry) {
    const shame = computeFillerShame(map);
    const cap = map.fillerVerifiedThrough ?? Number.POSITIVE_INFINITY;
    for (const arc of map.arcs) {
      if (arc.importance !== "skippable") continue;
      const eps = unionCount(arc.ranges, cap);
      if (eps <= 0) continue;
      rows.push({
        franchiseName: map.franchiseName,
        arcName: cleanArcName(arc.name),
        eps,
        pctOfSeries:
          shame.totalEps > 0 ? Math.round((eps / shame.totalEps) * 1000) / 10 : 0,
        hours: Math.floor(((eps * 24) / 60) * 10) / 10,
        verified: shame.verified,
        fillerListSlug: shame.fillerListSlug,
      });
    }
  }
  return rows.sort((a, b) => b.eps - a.eps).slice(0, limit);
}

export interface WorthWatchingRow {
  franchiseName: string;
  arcName: string;
  eps: number;
  hours: number;
  verified: boolean;
  fillerListSlug: string | null;
}

/**
 * Filler our own maps mark "recommended" — watch it anyway.
 * Today that is exactly one arc (One Piece G-8). We list what the
 * maps say, never pad the tier with invented picks.
 */
export function buildWorthWatchingFiller(
  registry: FranchiseArcMap[] = FILLER_SHAME_REGISTRY
): WorthWatchingRow[] {
  const rows: WorthWatchingRow[] = [];
  for (const map of registry) {
    const shame = computeFillerShame(map);
    const cap = map.fillerVerifiedThrough ?? Number.POSITIVE_INFINITY;
    for (const arc of map.arcs) {
      if (arc.importance !== "recommended") continue;
      const eps = unionCount(arc.ranges, cap);
      if (eps <= 0) continue;
      rows.push({
        franchiseName: map.franchiseName,
        arcName: cleanArcName(arc.name),
        eps,
        hours: Math.floor(((eps * 24) / 60) * 10) / 10,
        verified: shame.verified,
        fillerListSlug: shame.fillerListSlug,
      });
    }
  }
  return rows.sort((a, b) => b.eps - a.eps);
}

export interface TimeCostRow extends FillerShameRow {
  /** Episodes left after skipping skippable filler. */
  shortestEps: number;
  /** Shortest-path runtime at 24 min/ep, 1 decimal. */
  shortestHours: number;
  /** Full mapped runtime including filler, 1 decimal. */
  fullHours: number;
  verdict: string;
}

export function bingeVerdict(shortestHours: number): string {
  if (shortestHours <= 20) return "Weekend binge";
  if (shortestHours <= 50) return "One-month project";
  if (shortestHours <= 100) return "A season of your life";
  return "Lifestyle choice";
}

/** Time-cost ranking: shortest filler-skipped path first. */
export function buildTimeCost(
  registry: FranchiseArcMap[] = FILLER_SHAME_REGISTRY
): TimeCostRow[] {
  return registry
    .map(computeFillerShame)
    .map((row) => {
      const shortestEps = row.totalEps - row.fillerEps;
      const shortestHours = Math.round(((shortestEps * 24) / 60) * 10) / 10;
      return {
        ...row,
        shortestEps,
        shortestHours,
        fullHours: Math.round(((row.totalEps * 24) / 60) * 10) / 10,
        verdict: bingeVerdict(shortestHours),
      };
    })
    .sort((a, b) => a.shortestHours - b.shortestHours);
}
