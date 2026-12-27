import type { MetadataRoute } from 'next';
import { SEO_FRANCHISES } from '@/lib/seo/franchises';
import { FILLER_LISTS } from '@/lib/seo/filler-lists';
import { getCurrentSeasonSlug, getPreviousSeasonSlug } from '@/lib/anilist/get-season-anime';
import { listChartYears } from '@/lib/charts/year-chart';
import { getCharacters, getStudios } from '@/lib/charts/people-charts';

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
  return [...staticPages, ...peoplePages, ...chartPages, ...franchisePages, ...fillerPages, ...seasonPages];
}
