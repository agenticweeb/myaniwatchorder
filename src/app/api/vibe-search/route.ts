import { NextRequest, NextResponse } from "next/server";
import { queryAniList } from "@/lib/anilist-client";
import { checkApiRateLimit, getClientIp } from "@/lib/security";
import {
  describeConstraints,
  parseVibePrompt,
  type VibeConstraints,
} from "@/lib/vibe/parser";
import {
  rankCandidates,
  relaxationSteps,
  titleOf,
  type RankedCandidate,
  type VibeMedia,
} from "@/lib/vibe/rank";

export const dynamic = "force-dynamic";

const MEDIA_FIELDS = `
  id idMal title { english romaji native } format episodes duration averageScore popularity
  description genres tags { name rank }
  startDate { year } coverImage { large medium }
`;

const VIBE_QUERY = `
  query Vibe($search: String, $page: Int, $perPage: Int) {
    Page(page: $page, perPage: $perPage) {
      media(type: ANIME, isAdult: false, search: $search, sort: [SEARCH_MATCH, POPULARITY_DESC]) {
        ${MEDIA_FIELDS}
        recommendations(perPage: 30, sort: RATING_DESC) {
          nodes { mediaRecommendation { ${MEDIA_FIELDS} } }
        }
      }
    }
  }
`;

const BROWSE_QUERY = `
  query BrowseVibe(
    $page: Int, $perPage: Int,
    $genres: [String], $excludedGenres: [String],
    $tags: [String], $excludedTags: [String],
    $scoreGreater: Int, $episodesLesser: Int, $episodesGreater: Int,
    $yearGreater: FuzzyDateInt, $yearLesser: FuzzyDateInt,
    $formats: [MediaFormat], $statuses: [MediaStatus],
    $popularityLesser: Int
  ) {
    Page(page: $page, perPage: $perPage) {
      media(
        type: ANIME, isAdult: false,
        genre_in: $genres, genre_not_in: $excludedGenres,
        tag_in: $tags, tag_not_in: $excludedTags,
        averageScore_greater: $scoreGreater,
        episodes_lesser: $episodesLesser, episodes_greater: $episodesGreater,
        startDate_greater: $yearGreater, startDate_lesser: $yearLesser,
        format_in: $formats, status_in: $statuses,
        popularity_lesser: $popularityLesser,
        sort: [POPULARITY_DESC]
      ) { ${MEDIA_FIELDS} }
    }
  }
`;

/**
 * AniList genre_in/tag_in are AND filters, so sending every parsed
 * constraint narrows the pool to near-empty ("cozy fantasy with cooking"
 * = Slice of Life AND Fantasy AND Food excludes Dungeon Meshi). Send the
 * most specific axis (tags when present, else genres) plus exclusions and
 * numeric bounds; the ranker enforces/scores the rest locally.
 */
function browseVars(c: VibeConstraints): Record<string, unknown> {
  const vars: Record<string, unknown> = {
    page: 1,
    perPage: 50,
    genres: !c.tags.length && c.genres.length ? c.genres : undefined,
    tags: c.tags.length ? c.tags : undefined,
    excludedGenres: c.excludedGenres.length ? c.excludedGenres : undefined,
    excludedTags: c.excludedTags.length ? c.excludedTags : undefined,
    scoreGreater: c.minScore ? Math.round(c.minScore * 10) : undefined,
    episodesLesser: c.maxEpisodes ? c.maxEpisodes + 1 : undefined,
    episodesGreater: c.minEpisodes ? c.minEpisodes - 1 : undefined,
    yearGreater: c.yearRange ? c.yearRange.startYear * 10000 + 101 : undefined,
    yearLesser: c.yearRange ? Math.min(c.yearRange.endYear, 2099) * 10000 + 1231 : undefined,
    formats: c.formats,
    statuses: c.status ? [c.status] : undefined,
    popularityLesser: c.hiddenGem ? 100000 : undefined,
  };
  return Object.fromEntries(Object.entries(vars).filter(([, v]) => v !== undefined));
}

async function browse(c: VibeConstraints): Promise<VibeMedia[]> {
  const data = await queryAniList(BROWSE_QUERY, browseVars(c));
  return (data?.Page?.media || []) as VibeMedia[];
}

function mapRanked({ media, score, reasons }: RankedCandidate) {
  return {
    id: media.id,
    malId: media.idMal || media.id,
    anilistId: media.id,
    title: titleOf(media),
    titleJapanese: media.title?.native,
    imageUrl: media.coverImage?.large || media.coverImage?.medium || "",
    type: media.format || "TV",
    episodes: media.episodes ?? null,
    score: (media.averageScore || 0) / 10,
    synopsis: (media.description || "").replace(/<[^>]*>/g, ""),
    genres: media.genres || [],
    aired: media.startDate?.year ? String(media.startDate.year) : "",
    status: "",
    isFranchise: false,
    popularity: media.popularity || 0,
    vibeReasons: reasons,
    vibeMatchScore: Math.round(score * 10) / 10,
  };
}

const TARGET_RESULTS = 8;

export async function GET(request: NextRequest) {
  const prompt = new URL(request.url).searchParams.get("q")?.trim();
  if (!prompt) return NextResponse.json({ success: false, error: "Query 'q' required" }, { status: 400 });
  if (prompt.length > 200) return NextResponse.json({ success: false, error: "Query must be 200 characters or fewer" }, { status: 400 });

  const allowed = await checkApiRateLimit(`vibe:${getClientIp(request)}`, 30, 60);
  if (!allowed) {
    return NextResponse.json(
      { success: false, error: "Too many vibe searches — wait a minute and try again." },
      { status: 429 }
    );
  }

  try {
    const parsed = parseVibePrompt(prompt);
    const c = parsed.constraints;
    const relaxed: string[] = [];
    let reference: VibeMedia | undefined;
    let ranked: RankedCandidate[] = [];

    if (parsed.reference) {
      const data = await queryAniList(VIBE_QUERY, { search: parsed.reference, page: 1, perPage: 5 });
      reference = (data?.Page?.media?.[0] || undefined) as VibeMedia | undefined;
      let candidates: VibeMedia[] = (reference?.recommendations?.nodes || [])
        .map((node) => node.mediaRecommendation)
        .filter((m): m is VibeMedia => Boolean(m));
      if (!candidates.length) candidates = ((data?.Page?.media || []) as VibeMedia[]).slice(1);

      const ctx = { constraints: c, reference, isReferenceQuery: true };
      ranked = rankCandidates(candidates, ctx, {
        requireGenreMatch: c.genres.length > 0,
        requireTagMatch: c.tags.length > 0,
      });

      // Thin recommendation pool: supplement with a browse over the
      // reference's own genres, keeping the prompt's modifiers/exclusions.
      if (ranked.length < TARGET_RESULTS && reference?.genres?.length) {
        const supplement = await browse({ ...c, genres: reference.genres.slice(0, 2), tags: [] });
        ranked = rankCandidates([...candidates, ...supplement], ctx, {
          requireGenreMatch: c.genres.length > 0,
          requireTagMatch: c.tags.length > 0,
        });
        if (ranked.length) relaxed.push("added genre browse beyond recommendations");
      }
    } else {
      // Stepwise relaxation: widen the AniList pool until enough
      // candidates survive local filtering, and say what was relaxed.
      const pool: VibeMedia[] = [];
      for (const step of relaxationSteps(c)) {
        pool.push(...(await browse(step.constraints)));
        ranked = rankCandidates(pool, { constraints: step.constraints, isReferenceQuery: false });
        if (step.label !== "exact") relaxed.push(step.label);
        if (ranked.length >= TARGET_RESULTS) break;
      }
    }

    const recognized = describeConstraints(c, reference ? titleOf(reference) : undefined);
    return NextResponse.json({
      success: true,
      data: ranked.map(mapRanked),
      interpretation: {
        reference: reference ? titleOf(reference) : undefined,
        appliedFilters: recognized.length
          ? recognized
          : ["No specific constraints recognized — popular picks"],
        relaxed,
        resultCount: ranked.length,
      },
    });
  } catch (error) {
    console.error("Vibe search failed", error);
    return NextResponse.json({ success: false, error: "Vibe Search could not reach AniList right now." }, { status: 502 });
  }
}
