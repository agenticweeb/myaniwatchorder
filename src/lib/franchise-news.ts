/** Franchise news matching: only slugs with matched items get pages. */
import type { NewsItem } from "./news.ts";
export function newsForFranchise(items: NewsItem[], slug: string): NewsItem[] {
  return items.filter((i) => i.franchiseSlug === slug)
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}
export interface FranchiseNewsSummary {
  slug: string; count: number; latest: string;
  /** Sitemap gate: a lone non-renewal story is too thin to index. */
  sitemapEligible: boolean;
}
export function franchisesWithNews(items: NewsItem[]): FranchiseNewsSummary[] {
  const map = new Map<string, { slug: string; count: number; latest: string; major: boolean }>();
  for (const i of items) {
    if (!i.franchiseSlug) continue;
    const cur = map.get(i.franchiseSlug) ?? { slug: i.franchiseSlug, count: 0, latest: i.publishedAt, major: false };
    cur.count++; if (i.publishedAt > cur.latest) cur.latest = i.publishedAt;
    if (i.category === "renewal" || i.category === "announcement") cur.major = true;
    map.set(i.franchiseSlug, cur);
  }
  return [...map.values()]
    .map(({ major, ...rest }) => ({ ...rest, sitemapEligible: rest.count >= 2 || major }))
    .sort((a, b) => b.latest.localeCompare(a.latest));
}
