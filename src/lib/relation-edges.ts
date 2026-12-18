/**
 * Pure relation-graph edge/format/title helpers (Batch 2).
 *
 * Kept dependency-free (no Redis, no Next, no path aliases) so unit tests can
 * import them directly under node:test type-stripping.
 */

/** Relation types traversed as part of the franchise graph. */
export const FRANCHISE_RELATIONS = [
  "SEQUEL",
  "PREQUEL",
  "PARENT",
  "SIDE_STORY",
  "SPIN_OFF",
  "ALTERNATIVE",
  "ADAPTATION",
  // Recap/compilation/container edges are included (not silently dropped)
  // and flagged recap-style so tiering defaults them to Skip.
  "SUMMARY",
  "COMPILATION",
  "CONTAINS",
] as const;

/** Relation types that mark an entry as recap/compilation material. */
export const RECAP_RELATIONS = ["SUMMARY", "COMPILATION", "CONTAINS"] as const;

export function isRecapRelation(relationType?: string | null): boolean {
  return (RECAP_RELATIONS as readonly string[]).includes(
    (relationType || "").toUpperCase(),
  );
}

/**
 * Decide what to do with one relation edge.
 * - "include": traverse and add the node.
 * - "exclude-warn": do not traverse, but surface a warning (crossover prunes
 *   and any other unrecognized relation type — nothing drops silently).
 */
export function classifyRelationEdge(relationType?: string | null): {
  action: "include" | "exclude-warn";
  recap: boolean;
} {
  const type = (relationType || "unknown").toUpperCase();
  if ((FRANCHISE_RELATIONS as readonly string[]).includes(type)) {
    return { action: "include", recap: isRecapRelation(type) };
  }
  return { action: "exclude-warn", recap: false };
}

const NON_ANIME_FORMATS = [
  "MANGA",
  "NOVEL",
  "LIGHT_NOVEL",
  "ONE_SHOT",
  "DOUJIN",
  "DOUJINSHI",
  "MANHWA",
  "MANHUA",
];

/**
 * MUSIC entries (OP/ED videos) are anime-adjacent specials: they are kept in
 * the graph and mapped to SPECIAL by parseEntryFormat. Previously
 * isAnimeFormat excluded MUSIC while parseFormat mapped it — dead code that
 * silently dropped the entries. Now both agree: MUSIC is included as SPECIAL.
 */
export function isAnimeFormat(format?: string | null): boolean {
  if (!format) return true;
  return !NON_ANIME_FORMATS.includes(format.toUpperCase());
}

export function parseEntryFormat(
  format?: string | null,
  type?: string | null,
): string {
  const raw = (format || type || "TV").toUpperCase();
  if (raw === "MOVIE") return "MOVIE";
  if (raw === "OVA") return "OVA";
  if (raw === "ONA") return "ONA";
  if (raw === "SPECIAL" || raw === "MUSIC") return "SPECIAL";
  if (raw === "TV_SHORT") return "TV";
  if (NON_ANIME_FORMATS.includes(raw)) return "MANGA";
  return "TV";
}

/** Normalize a title for comparison: lowercase, strip punctuation/spacing. */
export function normalizeTitle(title: string): string {
  return title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "");
}

export interface RootCandidateTitles {
  english?: string | null;
  romaji?: string | null;
  native?: string | null;
}

/**
 * Validate a popularity-search root fallback: the candidate must actually be
 * the franchise that was asked for. Accepts exact normalized matches and
 * containment in either direction (e.g. "Gundam" vs "Mobile Suit Gundam",
 * "Fate Series" vs "Fate/stay night" is NOT accepted — "fateseries" is not
 * contained in "fatestaynight" — callers pass the SEO franchise name, and
 * curated/ID roots bypass search entirely). A minimum length guard stops
 * one-word generic queries matching everything.
 */
const QUERY_DESCRIPTOR_WORDS = new Set([
  "series",
  "universal",
  "century",
  "saga",
  "franchise",
  "collection",
]);

export function rootTitleMatches(
  query: string,
  candidate: RootCandidateTitles,
): boolean {
  // Strip franchise descriptor words from the query only: the SEO name
  // "Gundam Universal Century" must validate against the actual root title
  // "Mobile Suit Gundam", and "Monogatari Series" against "Bakemonogatari".
  const stripped = query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w && !QUERY_DESCRIPTOR_WORDS.has(w))
    .join(" ");
  const q = normalizeTitle(stripped || query);
  if (q.length < 3) return false;
  const titles = [candidate.english, candidate.romaji, candidate.native]
    .filter((t): t is string => Boolean(t))
    .map(normalizeTitle)
    .filter((t) => t.length >= 3);
  return titles.some((t) => t === q || t.includes(q) || q.includes(t));
}

/**
 * Pick the first search result whose title validates against the query.
 * Returns null when none validate — callers must fail rather than attach
 * the wrong franchise.
 */
export function pickValidatedRoot<T extends { title?: RootCandidateTitles }>(
  query: string,
  results: T[],
): T | null {
  return results.find((r) => rootTitleMatches(query, r.title ?? {})) ?? null;
}
