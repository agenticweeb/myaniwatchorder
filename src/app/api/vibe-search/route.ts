import { NextRequest, NextResponse } from "next/server";
import { queryAniList } from "@/lib/anilist-client";

export const dynamic = "force-dynamic";

const VIBE_QUERY = `
  query Vibe($search: String, $page: Int, $perPage: Int) {
    Page(page: $page, perPage: $perPage) {
      media(type: ANIME, isAdult: false, search: $search, sort: [SEARCH_MATCH, POPULARITY_DESC]) {
        id idMal title { english romaji native } format episodes duration averageScore popularity
        description genres tags { name rank }
        startDate { year } coverImage { large }
        recommendations(perPage: 30, sort: RATING_DESC) {
          nodes {
            mediaRecommendation {
              id idMal title { english romaji native } format episodes duration averageScore popularity
              description genres tags { name rank } startDate { year } coverImage { large }
            }
          }
        }
      }
    }
  }
`;

const BROWSE_QUERY = `
  query BrowseVibe(
    $page: Int,
    $perPage: Int,
    $genres: [String],
    $excludedGenres: [String],
    $tags: [String],
    $excludedTags: [String],
    $scoreGreater: Int,
    $episodesLesser: Int,
    $episodesGreater: Int,
    $yearGreater: FuzzyDateInt,
    $yearLesser: FuzzyDateInt,
    $formats: [MediaFormat]
  ) {
    Page(page: $page, perPage: $perPage) {
      media(
        type: ANIME,
        isAdult: false,
        genre_in: $genres,
        genre_not_in: $excludedGenres,
        tag_in: $tags,
        tag_not_in: $excludedTags,
        averageScore_greater: $scoreGreater,
        episodes_lesser: $episodesLesser,
        episodes_greater: $episodesGreater,
        startDate_greater: $yearGreater,
        startDate_lesser: $yearLesser,
        format_in: $formats,
        sort: [SCORE_DESC, POPULARITY_DESC]
      ) {
        id idMal title { english romaji native } format episodes duration averageScore popularity
        description genres tags { name rank } startDate { year } coverImage { large }
      }
    }
  }
`;

type Media = {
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
  coverImage?: { large?: string };
  recommendations?: { nodes?: { mediaRecommendation?: Media }[] };
};

type Constraint = {
  genres: string[];
  excludedGenres: string[];
  tags: string[];
  excludedTags: string[];
  maxEpisodes?: number;
  minEpisodes?: number;
  minScore?: number;
  yearRange?: { label: string; startYear: number; endYear: number };
  formats?: string[];
};

const GENRE_PATTERNS: Array<[RegExp, string]> = [
  [/\baction\b/, "Action"],
  [/\badventure\b/, "Adventure"],
  [/\b(?:comedy|funny|hilarious|parody)\b/, "Comedy"],
  [/\b(?:drama|emotional|sad|tearjerker|cry)\b/, "Drama"],
  [/\b(?:fantasy|magic|magical)\b/, "Fantasy"],
  [/\b(?:horror|scary|creepy|gore|disturbing)\b/, "Horror"],
  [/\b(?:mystery|detective|whodunit|puzzle)\b/, "Mystery"],
  [/\b(?:psychological|mind[- ]?bending|mindfuck|dark|grim|philosophical)\b/, "Psychological"],
  [/\b(?:romance|romantic|love story)\b/, "Romance"],
  [/\b(?:sci[- ]?fi|science fiction|scifi|cyberpunk|space|futuristic)\b/, "Sci-Fi"],
  [/\b(?:slice of life|cozy|chill|relaxing|healing|iyashikei|wholesome|comfort)\b/, "Slice of Life"],
  [/\b(?:sports|sport|basketball|volleyball|soccer|football|baseball)\b/, "Sports"],
  [/\b(?:supernatural|ghost|demon|occult)\b/, "Supernatural"],
  [/\b(?:thriller|suspense|intense|cat and mouse)\b/, "Thriller"],
  [/\b(?:mecha|robot|giant robot|gundam)\b/, "Mecha"],
  [/\becchi\b/, "Ecchi"],
];

const TAG_PATTERNS: Array<[RegExp, string]> = [
  [/\b(?:anti[- ]?hero|villain|evil protagonist|morally gr[ae]y)\b/, "Anti-Hero"],
  [/\b(?:female lead|female protagonist|woman lead)\b/, "Female Protagonist"],
  [/\b(?:male lead|male protagonist|man lead)\b/, "Male Protagonist"],
  [/\b(?:revenge|vengeance)\b/, "Revenge"],
  [/\b(?:time travel|time loop|timeline)\b/, "Time Travel"],
  [/\bisekai\b/, "Isekai"],
  [/\bharem\b/, "Harem"],
  [/\b(?:fanservice|fan service)\b/, "Ecchi"],
  [/\b(?:cyberpunk)\b/, "Cyberpunk"],
  [/\b(?:post[- ]?apocalyptic|apocalypse)\b/, "Post-Apocalyptic"],
  [/\b(?:seinen|mature|adult cast)\b/, "Seinen"],
  [/\b(?:shounen)\b/, "Shounen"],
];

function splitClauses(lower: string): { positive: string; negative: string } {
  const negMatches = [...lower.matchAll(/(?:without|no|exclude|excluding|not|avoid)\s+([^,.]+)/g)];
  const negative = negMatches.map((m) => m[1]).join(" ");
  let positive = lower;
  for (const m of negMatches) {
    positive = positive.replace(m[0], " ");
  }
  return { positive, negative };
}

function parsePrompt(prompt: string): { reference?: string; constraints: Constraint } {
  const value = prompt.trim();
  const lower = value.toLowerCase();
  const referenceMatch = lower.match(/(?:like|similar to|same vibe as)\s+(.+?)(?=\s+(?:but|without|with|no|from)\s+|$)/i);
  const reference = referenceMatch?.[1]?.replace(/["“”]/g, "").trim();

  const { positive, negative } = splitClauses(lower);

  const genres = new Set<string>();
  const excludedGenres = new Set<string>();
  const tags = new Set<string>();
  const excludedTags = new Set<string>();

  for (const [pattern, name] of GENRE_PATTERNS) {
    if (pattern.test(negative)) excludedGenres.add(name);
    else if (pattern.test(positive)) genres.add(name);
  }

  for (const [pattern, name] of TAG_PATTERNS) {
    if (name === "Ecchi") {
      if (pattern.test(negative)) excludedGenres.add("Ecchi");
      continue;
    }
    if (pattern.test(negative)) excludedTags.add(name);
    else if (pattern.test(positive)) tags.add(name);
  }

  const constraints: Constraint = {
    genres: [...genres],
    excludedGenres: [...excludedGenres],
    tags: [...tags],
    excludedTags: [...excludedTags],
  };

  if (/\b(?:movie|film|one sitting|single sitting)\b/.test(positive)) {
    constraints.formats = ["MOVIE"];
  } else if (/\b(?:very short|mini|under 13|one cour|12 eps?|12 episodes?)\b/.test(positive)) {
    constraints.maxEpisodes = 13;
  } else if (/\b(?:short|shorter|quick|under 26|brief)\b/.test(positive)) {
    constraints.maxEpisodes = 26;
  } else if (/\b(?:long|epic|50\+|100\+|multi-season)\b/.test(positive)) {
    constraints.minEpisodes = 50;
  }

  if (/\b(?:10\/10|masterpiece|peak|best|top rated|highly rated|well rated|excellent)\b/.test(positive)) {
    constraints.minScore = 8;
  } else if (/\b(?:good|decent|solid|7\+)\b/.test(positive)) {
    constraints.minScore = 7;
  }

  if (/\b(?:2020s|recent|modern|new)\b/.test(lower)) {
    constraints.yearRange = { label: "2020s", startYear: 2020, endYear: 2029 };
  } else if (/\b2010s\b/.test(lower)) {
    constraints.yearRange = { label: "2010s", startYear: 2010, endYear: 2019 };
  } else if (/\b2000s\b/.test(lower)) {
    constraints.yearRange = { label: "2000s", startYear: 2000, endYear: 2009 };
  } else if (/\b(?:1990s|90s)\b/.test(lower)) {
    constraints.yearRange = { label: "1990s", startYear: 1990, endYear: 1999 };
  } else if (/\b(?:1980s|80s|retro|classic|vintage|pre-1990)\b/.test(lower)) {
    constraints.yearRange = { label: "Pre-1995 Classic", startYear: 1960, endYear: 1995 };
  }

  return { reference, constraints };
}

function titleOf(media: Media) {
  return media.title?.english || media.title?.romaji || media.title?.native || "Untitled";
}

function mapMedia(media: Media, reasons: string[], matchScore: number) {
  return {
    id: media.id,
    malId: media.idMal || media.id,
    anilistId: media.id,
    title: titleOf(media),
    titleJapanese: media.title?.native,
    imageUrl: media.coverImage?.large || "",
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
    vibeMatchScore: Math.round(matchScore),
  };
}

export async function GET(request: NextRequest) {
  const prompt = new URL(request.url).searchParams.get("q")?.trim();
  if (!prompt) return NextResponse.json({ success: false, error: "Query 'q' required" }, { status: 400 });
  if (prompt.length > 200) return NextResponse.json({ success: false, error: "Query must be 200 characters or fewer" }, { status: 400 });

  try {
    const parsed = parsePrompt(prompt);
    const c = parsed.constraints;
    let candidates: Media[] = [];
    let reference: Media | undefined;

    if (parsed.reference) {
      const data = await queryAniList(VIBE_QUERY, { search: parsed.reference, page: 1, perPage: 5 });
      reference = data?.Page?.media?.[0];
      candidates = (reference?.recommendations?.nodes || [])
        .map((node: any) => node.mediaRecommendation)
        .filter(Boolean);
      if (!candidates.length) candidates = (data?.Page?.media || []).slice(1);
    } else {
      const vars: Record<string, unknown> = {
        page: 1,
        perPage: 50,
        genres: c.genres.length ? c.genres : undefined,
        excludedGenres: c.excludedGenres.length ? c.excludedGenres : undefined,
        tags: c.tags.length ? c.tags : undefined,
        excludedTags: c.excludedTags.length ? c.excludedTags : undefined,
        scoreGreater: c.minScore ? c.minScore * 10 : undefined,
        episodesLesser: c.maxEpisodes ? c.maxEpisodes + 1 : undefined,
        episodesGreater: c.minEpisodes ? c.minEpisodes - 1 : undefined,
        yearGreater: c.yearRange ? c.yearRange.startYear * 10000 + 101 : undefined,
        yearLesser: c.yearRange ? c.yearRange.endYear * 10000 + 1231 : undefined,
        formats: c.formats,
      };
      const cleanVars = Object.fromEntries(Object.entries(vars).filter(([, v]) => v !== undefined));
      const data = await queryAniList(BROWSE_QUERY, cleanVars);
      candidates = data?.Page?.media || [];
    }

    const referenceEpisodes = reference?.episodes || undefined;
    const referenceGenres = new Set(reference?.genres || []);
    const referenceTags = new Set(
      (reference?.tags || []).filter((tag) => (tag.rank || 0) >= 50).map((tag) => tag.name)
    );

    const results = candidates
      .filter((candidate, index, all) => all.findIndex((item) => item.id === candidate.id) === index)
      .filter((candidate) => {
        const tags = new Set((candidate.tags || []).map((tag) => tag.name));
        const genres = new Set(candidate.genres || []);
        if (c.excludedTags.some((name) => tags.has(name))) return false;
        if (c.excludedGenres.some((name) => genres.has(name))) return false;
        if (c.genres.length && !c.genres.some((name) => genres.has(name))) return false;
        if (c.tags.length && !c.tags.some((name) => tags.has(name))) return false;
        if (c.maxEpisodes && (!candidate.episodes || candidate.episodes > c.maxEpisodes)) return false;
        if (c.minEpisodes && (!candidate.episodes || candidate.episodes < c.minEpisodes)) return false;
        if (
          referenceEpisodes &&
          /\b(?:shorter|short|brief|quick)\b/.test(prompt.toLowerCase()) &&
          (!candidate.episodes || candidate.episodes >= referenceEpisodes)
        ) {
          return false;
        }
        if (c.minScore && (candidate.averageScore || 0) / 10 < c.minScore) return false;
        if (
          c.yearRange &&
          candidate.startDate?.year &&
          (candidate.startDate.year < c.yearRange.startYear || candidate.startDate.year > c.yearRange.endYear)
        ) {
          return false;
        }
        return true;
      })
      .map((candidate) => {
        const candidateGenres = new Set(candidate.genres || []);
        const candidateTags = new Set((candidate.tags || []).map((tag) => tag.name));
        const genreOverlap = [...referenceGenres].filter((genre) => candidateGenres.has(genre)).length;
        const tagOverlap = [...referenceTags].filter((tag) => candidateTags.has(tag)).length;
        const matchedGenres = c.genres.filter((g) => candidateGenres.has(g)).length;
        let score = (candidate.averageScore || 0) / 10;
        score += genreOverlap * 1.8 + tagOverlap * 0.7 + matchedGenres * 2.0;

        const reasons: string[] = [];
        if (reference) reasons.push(`Similar to ${titleOf(reference)} (${genreOverlap || 1} shared genres)`);
        if (referenceEpisodes && candidate.episodes && candidate.episodes < referenceEpisodes) {
          reasons.push(`${candidate.episodes} eps vs ${referenceEpisodes} for ${titleOf(reference!)}`);
        }
        for (const g of c.genres) {
          if (candidateGenres.has(g)) reasons.push(g);
        }
        for (const t of c.tags) {
          if (candidateTags.has(t)) reasons.push(t);
        }
        if (c.yearRange && candidate.startDate?.year) reasons.push(`${candidate.startDate.year}`);
        if ((candidate.averageScore || 0) >= 80) {
          reasons.push(`${((candidate.averageScore || 0) / 10).toFixed(1)}★ AniList`);
        }
        return mapMedia(candidate, reasons.slice(0, 3), score);
      })
      .sort((a, b) => (b.vibeMatchScore || 0) - (a.vibeMatchScore || 0) || (b.score || 0) - (a.score || 0))
      .slice(0, 12);

    const appliedFilters: string[] = [
      ...(reference ? [`Like: ${titleOf(reference)}`] : []),
      ...c.genres,
      ...c.tags,
      ...c.excludedGenres.map((g) => `No ${g}`),
      ...c.excludedTags.map((t) => `No ${t}`),
      ...(c.maxEpisodes ? [`≤ ${c.maxEpisodes} eps`] : []),
      ...(c.minEpisodes ? [`≥ ${c.minEpisodes} eps`] : []),
      ...(c.minScore ? [`${c.minScore}★+`] : []),
      ...(c.yearRange ? [c.yearRange.label] : []),
    ];

    return NextResponse.json({
      success: true,
      data: results,
      interpretation: {
        reference: reference ? titleOf(reference) : undefined,
        appliedFilters,
        resultCount: results.length,
      },
    });
  } catch (error) {
    console.error("Vibe search failed", error);
    return NextResponse.json({ success: false, error: "Vibe Search could not reach AniList right now." }, { status: 502 });
  }
}
