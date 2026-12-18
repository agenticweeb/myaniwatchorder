import { SEO_FRANCHISES } from "./franchises.ts";
import { FILLER_LISTS } from "./filler-lists.ts";

/**
 * Internal-link clusters, derived from the same slug registries the
 * sitemap uses — so every sitemap URL is reachable from at least one
 * server-rendered <a> cluster and none is orphaned. Pure data helpers;
 * pages render the links in initial HTML.
 */

export interface InternalLink {
  href: string;
  label: string;
}

/** Filler guides matching a franchise slug (may be several, e.g. Naruto). */
export function fillerLinksForFranchise(slug: string): InternalLink[] {
  return FILLER_LISTS.filter(
    (f) => f.watchOrderSlug === slug || f.slug === slug
  ).map((f) => ({
    href: `/filler-list/${f.slug}`,
    label: `${f.arcMap.franchiseName} filler list`,
  }));
}

/** Watch-order guide matching a filler-list slug, when one exists. */
export function watchOrderLinkForFiller(slug: string): InternalLink | null {
  const entry = FILLER_LISTS.find((f) => f.slug === slug);
  if (!entry?.watchOrderSlug) return null;
  const franchise = SEO_FRANCHISES.find((f) => f.slug === entry.watchOrderSlug);
  if (!franchise) return null;
  return {
    href: `/watch-order/${franchise.slug}`,
    label: `${franchise.name} watch order`,
  };
}

/** Sibling filler guides (same franchise family), excluding self. */
export function siblingFillerLinks(slug: string): InternalLink[] {
  const entry = FILLER_LISTS.find((f) => f.slug === slug);
  if (!entry?.watchOrderSlug) return [];
  return FILLER_LISTS.filter(
    (f) => f.slug !== slug && f.watchOrderSlug === entry.watchOrderSlug
  ).map((f) => ({
    href: `/filler-list/${f.slug}`,
    label: `${f.arcMap.franchiseName} filler list`,
  }));
}

/** Other franchise guides for cross-linking (deterministic rotation). */
export function relatedFranchiseLinks(slug: string, count = 6): InternalLink[] {
  const index = SEO_FRANCHISES.findIndex((f) => f.slug === slug);
  const pool = SEO_FRANCHISES.filter((f) => f.slug !== slug);
  const start = index >= 0 ? index % pool.length : 0;
  const rotated = [...pool.slice(start), ...pool.slice(0, start)];
  return rotated.slice(0, count).map((f) => ({
    href: `/watch-order/${f.slug}`,
    label: `${f.name} watch order`,
  }));
}

export function seasonLinks(currentSlug: string, previousSlug: string): InternalLink[] {
  const label = (slug: string) =>
    slug
      .split("-")
      .map((part) => (/^\d+$/.test(part) ? part : part.charAt(0).toUpperCase() + part.slice(1)))
      .join(" ");
  return [
    { href: `/season/${currentSlug}`, label: `${label(currentSlug)} anime` },
    { href: `/season/${previousSlug}`, label: `${label(previousSlug)} anime` },
  ];
}

/** Every sitemap path, for orphan checks in tests. */
export function sitemapPaths(currentSeason: string, previousSeason: string): string[] {
  return [
    "/",
    "/watch-order",
    "/filler-list",
    "/about",
    "/methodology",
    "/privacy",
    "/terms",
    ...SEO_FRANCHISES.map((f) => `/watch-order/${f.slug}`),
    ...FILLER_LISTS.map((f) => `/filler-list/${f.slug}`),
    `/season/${currentSeason}`,
    `/season/${previousSeason}`,
  ];
}

/**
 * Paths reachable from server-rendered index/cluster pages:
 * /watch-order lists every franchise, /filler-list lists every filler
 * guide, and the shared cluster links both indexes + both seasons.
 */
export function clusterReachablePaths(
  currentSeason: string,
  previousSeason: string
): Set<string> {
  const paths = new Set<string>([
    "/",
    "/watch-order",
    "/filler-list",
    "/about",
    "/methodology",
    "/privacy",
    "/terms",
    `/season/${currentSeason}`,
    `/season/${previousSeason}`,
  ]);
  for (const f of SEO_FRANCHISES) paths.add(`/watch-order/${f.slug}`);
  for (const f of FILLER_LISTS) paths.add(`/filler-list/${f.slug}`);
  return paths;
}
