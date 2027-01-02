export interface ArcEpisodeRange {
  mediaId: number;
  startEpisode: number;
  endEpisode: number;
}

export type ArcImportance = 'core' | 'recommended' | 'skippable' | 'unverified';

export interface CuratedArc {
  id: string;
  name: string;
  shortName?: string;
  order: number;
  ranges: ArcEpisodeRange[];
  importance?: ArcImportance;
}

export interface FranchiseArcMap {
  rootAnilistId: number;
  franchiseName: string;
  primaryMediaIds: number[];
  arcs: CuratedArc[];
  version: number;
  updatedAt: string;
  /**
   * Episode-level pure-filler ranges for shows whose filler is scattered
   * single episodes rather than arcs (Detective Conan). Subtracted from
   * arc ranges when building innerOrder; arcs still tile the full span.
   */
  fillerRanges?: ArcEpisodeRange[];
  /**
   * Last episode whose filler status was verified against a source.
   * Episodes past this are airing/unverified and must be disclosed as
   * such — never silently reported as zero filler.
   */
  fillerVerifiedThrough?: number;
  /** Latest episode known to have aired, even if past fillerVerifiedThrough. */
  airedThrough?: number;
}
