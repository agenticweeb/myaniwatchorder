import type { MetadataRoute } from 'next';
import { SEO_FRANCHISES } from '@/lib/seo/franchises';
import { FILLER_LISTS } from '@/lib/seo/filler-lists';
import { getCurrentSeasonSlug, getPreviousSeasonSlug } from '@/lib/anilist/get-season-anime';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://aniwatchorder.cc';

  // 1. Core static & directory pages
  const staticPages: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/`,
      changeFrequency: 'daily' as const,
      priority: 1,
    },
    {
      url: `${baseUrl}/watch-order`,
      changeFrequency: 'weekly' as const,
      priority: 0.9,
    },
    {
      url: `${baseUrl}/filler-list`,
      changeFrequency: 'weekly' as const,
      priority: 0.9,
    },
    {
      url: `${baseUrl}/about`,
      changeFrequency: 'monthly' as const,
      priority: 0.8,
    },
    {
      url: `${baseUrl}/methodology`,
      changeFrequency: 'monthly' as const,
      priority: 0.8,
    },
    {
      url: `${baseUrl}/privacy`,
      changeFrequency: 'yearly' as const,
      priority: 0.3,
    },
    {
      url: `${baseUrl}/terms`,
      changeFrequency: 'yearly' as const,
      priority: 0.3,
    },
  ];

  // 2. Franchise watch-order guides
  const franchisePages: MetadataRoute.Sitemap = SEO_FRANCHISES.map(franchise => ({
    url: `${baseUrl}/watch-order/${franchise.slug}`,
    changeFrequency: 'weekly' as const,
    priority: 0.9,
  }));

  // 3. Episode-level filler list pages
  const fillerPages: MetadataRoute.Sitemap = FILLER_LISTS.map(item => ({
    url: `${baseUrl}/filler-list/${item.slug}`,
    changeFrequency: 'weekly' as const,
    priority: 0.85,
  }));

  // 4. Season pages (current + previous)
  const seasonPages: MetadataRoute.Sitemap = [
    getCurrentSeasonSlug(),
    getPreviousSeasonSlug(),
  ].map(slug => ({
    url: `${baseUrl}/season/${slug}`,
    changeFrequency: 'daily' as const,
    priority: 0.8,
  }));

  return [...staticPages, ...franchisePages, ...fillerPages, ...seasonPages];
}
