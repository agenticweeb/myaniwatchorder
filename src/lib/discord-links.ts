import { SEO_FRANCHISES } from "./seo/franchises.ts";

/**
 * Discord embed link resolution: point at the crawlable SEO guide
 * (/watch-order/[slug]) whenever the title matches a known franchise —
 * by AniList id first, then exact normalized name — and only fall back
 * to the homepage search deep link for everything else.
 */

const SITE_URL = "https://aniwatchorder.cc";

function normalizeTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function resolveFranchiseSlug(input: {
  title?: string | null;
  anilistId?: number | null;
}): string | null {
  if (input.anilistId) {
    const byId = SEO_FRANCHISES.find((f) => f.anilistId === input.anilistId);
    if (byId) return byId.slug;
  }
  if (input.title) {
    const needle = normalizeTitle(input.title);
    if (needle) {
      const byName = SEO_FRANCHISES.find(
        (f) => normalizeTitle(f.name) === needle
      );
      if (byName) return byName.slug;
    }
  }
  return null;
}

export function resolveWatchOrderUrl(input: {
  title?: string | null;
  anilistId?: number | null;
}): string {
  const slug = resolveFranchiseSlug(input);
  if (slug) return `${SITE_URL}/watch-order/${slug}`;
  return `${SITE_URL}/?q=${encodeURIComponent(input.title || "")}`;
}
