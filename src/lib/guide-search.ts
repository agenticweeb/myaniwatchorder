import { SEO_FRANCHISES } from "./seo/franchises.ts";

/** Aliases fans actually type -> guide slug. Only slugs that exist. */
const ALIASES: Record<string, string> = {
  fate: "fate-series",
  "fate stay night": "fate-series",
  "fate zero": "fate-series",
  monogatari: "monogatari-series",
  bakemonogatari: "monogatari-series",
  gundam: "gundam-uc",
  evangelion: "neon-genesis-evangelion",
  eva: "neon-genesis-evangelion",
  jojo: "jojo-bizarre-adventure",
  "jojos bizarre adventure": "jojo-bizarre-adventure",
  aot: "attack-on-titan",
  "attack on titan": "attack-on-titan",
  mha: "my-hero-academia",
  "boku no hero academia": "my-hero-academia",
  jjk: "jujutsu-kaisen",
  "demon slayer": "demon-slayer",
  kimetsu: "demon-slayer",
  hxh: "hunter-x-hunter",
  "hunter x hunter": "hunter-x-hunter",
  steinsgate: "steins-gate",
  "steins gate": "steins-gate",
  haruhi: "haruhi-suzumiya",
  toaru: "toaru-series",
  index: "toaru-series",
  railgun: "toaru-series",
};

export function normalizeQuery(q: string): string {
  return q
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

/**
 * Resolve a search query to a guide slug, or null when there is no
 * confident match (caller falls back to search results). Exact
 * name/slug/alias wins; otherwise a unique name-contains match.
 * Ambiguous queries never guess.
 */
export function resolveGuideSlug(query: string): string | null {
  const q = normalizeQuery(query ?? "");
  if (!q) return null;
  const slugs = new Set(SEO_FRANCHISES.map((f) => f.slug));
  if (ALIASES[q] && slugs.has(ALIASES[q])) return ALIASES[q];
  for (const f of SEO_FRANCHISES) {
    if (normalizeQuery(f.name) === q || normalizeQuery(f.slug) === q) return f.slug;
  }
  if (q.length < 3) return null;
  const contains = SEO_FRANCHISES.filter(
    (f) => normalizeQuery(f.name).includes(q) || normalizeQuery(f.slug).includes(q),
  );
  return contains.length === 1 ? contains[0].slug : null;
}

export function searchDestination(query: string): string {
  const slug = resolveGuideSlug(query);
  if (slug) return `/watch-order/${slug}`;
  const q = (query ?? "").trim();
  return q ? `/discover?q=${encodeURIComponent(q)}#deep-library` : "/discover";
}
