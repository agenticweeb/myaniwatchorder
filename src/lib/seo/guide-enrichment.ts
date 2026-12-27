/** Thin-guide audit + data-driven enrichment. Existing data only:
 *  SEO_FRANCHISES, editorial guides, curated franchises, order debates,
 *  DNA profiles, tiers. No invented episode counts or facts. */
import { SEO_FRANCHISES } from "./franchises.ts";
import { ORDER_DEBATES } from "./order-debates.ts";
import { FRANCHISE_DNA_PROFILES } from "./dna-profiles.ts";
import { SEO_TIERS } from "./tiers.ts";

export const EDITORIAL_SLUGS = ["fate-series","monogatari-series","steins-gate","gundam-uc","one-piece","naruto","bleach","dragon-ball","neon-genesis-evangelion","jojo-bizarre-adventure","toaru-series","haruhi-suzumiya"];
/** Curated names mapped to SEO slugs (curated-franchises.ts franchise field). */
export const CURATED_SLUGS = ["fate-series","jojo-bizarre-adventure","one-piece","naruto","bleach","monogatari-series","steins-gate","gundam-uc","neon-genesis-evangelion","attack-on-titan"];
/** Next 5 by likely demand: beginner-gateway tier placement in tiers.ts +
 *  matched news presence (chainsaw-man, demon-slayer) + curated depth (AoT).
 *  Demand signal is our own tier/news data, labelled as such. */
export const ENRICHED_SLUGS = ["attack-on-titan","demon-slayer","jujutsu-kaisen","my-hero-academia","chainsaw-man"];

export interface GuideAudit { slug: string; name: string; curated: boolean; editorial: boolean; debate: boolean; dna: boolean; thin: boolean }
export function auditGuides(): GuideAudit[] {
  return SEO_FRANCHISES.map((f) => {
    const curated = CURATED_SLUGS.includes(f.slug);
    const editorial = EDITORIAL_SLUGS.includes(f.slug);
    return {
      slug: f.slug, name: f.name, curated, editorial,
      debate: ORDER_DEBATES.some((d) => d.slug === f.slug),
      dna: Boolean(FRANCHISE_DNA_PROFILES[f.slug]),
      thin: !curated && !editorial,
    };
  });
}
export interface GuideEnrichment {
  slug: string; name: string; description: string; coverImage: string | null;
  tierLabel: string | null; tierTag: string | null;
  dna: { label: string; value: number }[] | null;
  curated: boolean; thin: boolean; debateQuestion: string | null;
  catchupNote: string; courtHref: string | null; newsHref: string;
}
export function guideEnrichment(slug: string, opts: { hasCalculator?: boolean } = {}): GuideEnrichment | null {
  if (!ENRICHED_SLUGS.includes(slug)) return null;
  const f = SEO_FRANCHISES.find((x) => x.slug === slug);
  if (!f) return null;
  let tierLabel: string | null = null; let tierTag: string | null = null;
  for (const tier of SEO_TIERS) {
    const hit = tier.anime.find((a) => a.slug === slug);
    if (hit) { tierLabel = tier.name; tierTag = hit.tag; break; }
  }
  const profile = FRANCHISE_DNA_PROFILES[slug];
  const debate = ORDER_DEBATES.find((d) => d.slug === slug);
  return {
    slug, name: f.name, description: f.description, coverImage: f.coverImage ?? null,
    tierLabel, tierTag,
    dna: profile ? [
      { label: "Non-linearity", value: profile.dna.nonLinearity },
      { label: "Entry clarity", value: profile.dna.entryClarity },
      { label: "Density", value: profile.dna.density },
      { label: "Sequel depth", value: profile.dna.sequelDepth },
      { label: "Branch factor", value: profile.dna.branchFactor },
    ] : null,
    curated: CURATED_SLUGS.includes(slug),
    thin: !CURATED_SLUGS.includes(slug) && !EDITORIAL_SLUGS.includes(slug),
    debateQuestion: debate?.question ?? null,
    catchupNote: opts.hasCalculator === false
      ? "Catch-up math lands with the full guide's calculator when it loads; until then the Sequel Panic Room runs the same tiers from renewal news, no guessed deadline."
      : "Use the catch-up calculator above with your premiere date: it does the hours-per-day math from this guide's episode total, no guessed deadline.",
    courtHref: debate ? "/court" : null,
    newsHref: `/news/${slug}`,
  };
}
