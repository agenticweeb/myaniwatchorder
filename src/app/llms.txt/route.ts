import { SEO_FRANCHISES } from '@/lib/seo/franchises';
import { FILLER_LISTS } from '@/lib/seo/filler-lists';

export function GET() {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://aniwatchorder.cc';
  
  const franchiseUrls = SEO_FRANCHISES.map(f => 
    `- ${f.name}: ${siteUrl}/watch-order/${f.slug}`
  ).join('\n');

  const fillerUrls = FILLER_LISTS.map(f =>
    `- ${f.arcMap.franchiseName} Filler List: ${siteUrl}/filler-list/${f.slug}`
  ).join('\n');

  const content = `# MyAniWatchOrder

> MyAniWatchOrder is a database-grounded anime watch order engine that maps AniList's verified relation edges into deterministic, spoiler-safe timelines and episode-level filler guides.

## Key Pages
- Homepage: ${siteUrl}/
- Watch Order Directory: ${siteUrl}/watch-order
- Filler Lists Directory: ${siteUrl}/filler-list
- Methodology: ${siteUrl}/methodology
- About: ${siteUrl}/about

## Top Franchise Watch Order Guides (Ground Truth)
${franchiseUrls}

## Episode-Level Filler Lists
${fillerUrls}
`;

  return new Response(content, {
    headers: {
      'Content-Type': 'text/plain',
      'Cache-Control': 'public, max-age=3600, s-maxage=86400',
    },
  });
}
