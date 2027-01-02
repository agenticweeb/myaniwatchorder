import type { ArcImportance, CuratedArc, FranchiseArcMap } from "@/types/arc-map";
import type { EntryTier, InnerOrder } from "@/types/intelligent";

/**
 * Tier for a synthetic arc entry, derived from the arc's own importance —
 * never inherited from the parent entry, so a filler arc inside an
 * essential series can never display as "Essential".
 */
export function tierForArcImportance(importance: ArcImportance | undefined): EntryTier {
  switch (importance) {
    case "skippable":
      return "skip";
    case "recommended":
      return "recommended";
    case "unverified":
      return "optional";
    case "core":
    default:
      return "essential";
  }
}

export interface ExpandedArc {
  episodeCount: number;
  episodeRange: string;
  tier: EntryTier;
}

/** Expand ALL ranges of an arc (multi-range arcs are common: interleaved filler). */
export function expandArc(arc: CuratedArc, entryEpisodeCount?: number): ExpandedArc {
  let episodeCount = 0;
  const labels: string[] = [];
  for (const range of arc.ranges) {
    const end =
      range.endEpisode === Infinity
        ? entryEpisodeCount || range.startEpisode
        : range.endEpisode;
    if (end >= range.startEpisode) episodeCount += end - range.startEpisode + 1;
    labels.push(
      range.startEpisode === end ? `${range.startEpisode}` : `${range.startEpisode}-${end}`
    );
  }
  return {
    episodeCount,
    episodeRange: labels.join(", "),
    tier: tierForArcImportance(arc.importance),
  };
}

/**
 * Convert a curated arc map into innerOrder episode ranges for one media
 * entry. This is what keeps arc-mapped long-runners (One Piece, Detective
 * Conan, Naruto Shippuden, …) off the Jikan fallback and its 400-episode cap.
 *
 * Honesty note: arc maps carry core/recommended/skippable importance only.
 * They do not encode the Manga Canon / Mixed / Anime Canon split, so ranges
 * are typed canon vs pure_filler here — mixed episodes stay grouped with
 * their arc, exactly as the filler pages disclose.
 */
export function arcMapToInnerOrder(
  arcMap: FranchiseArcMap,
  mediaId: number,
  entryEpisodeCount?: number
): InnerOrder | null {
  const ranges: InnerOrder["ranges"] = [];
  let canonEpisodes = 0;
  let fillerEpisodes = 0;
  const skipEpisodes: number[] = [];
  const watchEpisodes: number[] = [];

  // Scattered-episode filler (Detective Conan): exact ranges subtracted
  // from whichever arc contains them.
  const fillerSet = new Set<number>();
  for (const range of arcMap.fillerRanges ?? []) {
    if (range.mediaId !== mediaId) continue;
    const end =
      range.endEpisode === Infinity
        ? entryEpisodeCount || range.startEpisode
        : range.endEpisode;
    for (let ep = range.startEpisode; ep <= end; ep++) fillerSet.add(ep);
  }

  const arcs = [...arcMap.arcs].sort((a, b) => a.order - b.order);
  for (const arc of arcs) {
    if (arc.importance === "unverified") continue; // aired, unclassified: never canon/filler
    const isFillerArc = arc.importance === "skippable";
    for (const range of arc.ranges) {
      if (range.mediaId !== mediaId) continue;
      const end =
        range.endEpisode === Infinity
          ? entryEpisodeCount || range.startEpisode
          : range.endEpisode;
      if (end < range.startEpisode) continue;
      // Split the arc range at filler boundaries so ranges stay honest.
      let segmentStart = range.startEpisode;
      let segmentFiller = isFillerArc || fillerSet.has(segmentStart);
      const flush = (segmentEnd: number) => {
        if (segmentEnd < segmentStart) return;
        ranges.push({
          start: segmentStart,
          end: segmentEnd,
          type: segmentFiller ? "pure_filler" : "canon",
          title: segmentFiller && !isFillerArc ? `${arc.name} (filler)` : arc.name,
        });
        const count = segmentEnd - segmentStart + 1;
        if (segmentFiller) {
          fillerEpisodes += count;
          for (let ep = segmentStart; ep <= segmentEnd; ep++) skipEpisodes.push(ep);
        } else {
          canonEpisodes += count;
          for (let ep = segmentStart; ep <= segmentEnd; ep++) watchEpisodes.push(ep);
        }
      };
      for (let ep = range.startEpisode + 1; ep <= end; ep++) {
        const epFiller = isFillerArc || fillerSet.has(ep);
        if (epFiller !== segmentFiller) {
          flush(ep - 1);
          segmentStart = ep;
          segmentFiller = epFiller;
        }
      }
      flush(end);
    }
  }

  if (ranges.length === 0) return null;
  ranges.sort((a, b) => a.start - b.start);
  return {
    totalEpisodes: canonEpisodes + fillerEpisodes,
    canonEpisodes,
    fillerEpisodes,
    ranges,
    skipEpisodes,
    watchEpisodes,
  };
}
