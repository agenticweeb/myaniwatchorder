import type { MetadataRoute } from 'next';
import { SEO_FRANCHISES } from '@/lib/seo/franchises';
import { FILLER_LISTS } from '@/lib/seo/filler-lists';
import { getCurrentSeasonSlug, getPreviousSeasonSlug } from '@/lib/anilist/get-season-anime';
import { listChartYears } from '@/lib/charts/year-chart';
import { getCharacters, getStudios } from '@/lib/charts/people-charts';
import { getNews } from '@/lib/news';
import { franchisesWithNews } from '@/lib/franchise-news';

export const revalidate = 3600;

// Google ignores <priority> and <changefreq>, and only uses <lastmod>
// when it is consistently and verifiably accurate. So: no priority/
// changeFrequency anywhere, and lastmod only where a real content
// timestamp exists (arc-map updatedAt for filler pages). Franchise pages
// have no per-page editorial timestamp in the data yet, so lastmod is
// omitted rather than synthesized from build/serve time.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://aniwatchorder.cc';

  const staticPages: MetadataRoute.Sitemap = [
    { url: `${baseUrl}/` },
    { url: `${baseUrl}/watch-order` },
    { url: `${baseUrl}/filler-list` },
    { url: `${baseUrl}/about` },
    { url: `${baseUrl}/methodology` },
    { url: `${baseUrl}/privacy` },
    { url: `${baseUrl}/terms` },
    { url: `${baseUrl}/charts/filler-hall-of-shame` },
    { url: `${baseUrl}/charts/time-cost` },
    { url: `${baseUrl}/start-cold` },
    { url: `${baseUrl}/news` },
    { url: `${baseUrl}/discover` },
    { url: `${baseUrl}/play` },
    { url: `${baseUrl}/passport` },
    { url: `${baseUrl}/court` },
    { url: `${baseUrl}/panic` },
    { url: `${baseUrl}/discover/short-finished` },
    { url: `${baseUrl}/discover/zero-filler` },
    { url: `${baseUrl}/discover/hidden-gems` },
  ];

  const franchisePages: MetadataRoute.Sitemap = SEO_FRANCHISES.map((franchise) => ({
    url: `${baseUrl}/watch-order/${franchise.slug}`,
  }));

  const fillerPages: MetadataRoute.Sitemap = FILLER_LISTS.map((item) => ({
    url: `${baseUrl}/filler-list/${item.slug}`,
    // Real data timestamp from the arc map itself.
    lastModified: item.arcMap.updatedAt,
  }));

  const seasonPages: MetadataRoute.Sitemap = [
    getCurrentSeasonSlug(),
    getPreviousSeasonSlug(),
  ].map((slug) => ({
    url: `${baseUrl}/season/${slug}`,
  }));

  // Chart years only where data exists on disk (archive backfill adds
  // 2010-2025 once scripts/snapshot-archive.mjs has run in Actions).
  const chartPages: MetadataRoute.Sitemap = (await listChartYears()).map((year) => ({
    url: `${baseUrl}/charts/${year}`,
  }));

  const [characters, studios] = await Promise.all([getCharacters(), getStudios()]);
  const peoplePages: MetadataRoute.Sitemap = [
    ...(characters.items.length > 0 ? [{ url: `${baseUrl}/charts/characters` }] : []),
    ...(studios.items.length > 0 ? [{ url: `${baseUrl}/charts/studios` }] : []),
  ];
  // Franchise news: page exists for any matched slug, but sitemap only
  // lists >=2 stories or a renewal/announcement (thin-page gate).
  // lastmod = latest matched story's publishedAt, a real data date.
  const franchiseNewsPages: MetadataRoute.Sitemap = franchisesWithNews(getNews().items)
    .filter((f) => f.sitemapEligible && SEO_FRANCHISES.some((x) => x.slug === f.slug))
    .map((f) => ({ url: `${baseUrl}/news/${f.slug}`, lastModified: f.latest }));
  const similarPages: MetadataRoute.Sitemap = [
    "fate-series", "steins-gate", "attack-on-titan", "demon-slayer",
    "jujutsu-kaisen", "chainsaw-man", "hunter-x-hunter", "vinland-saga",
    "mushoku-tensei", "cyberpunk-edgerunners", "jojo-bizarre-adventure",
    "my-hero-academia",
  ].map((slug) => ({ url: `${baseUrl}/similar/${slug}` }));
  return [...staticPages, ...similarPages, ...peoplePages, ...chartPages, ...franchisePages, ...fillerPages, ...seasonPages, ...franchiseNewsPages];
}
