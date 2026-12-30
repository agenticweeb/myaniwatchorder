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
- Watch Order Directory (most confusing orders settled): ${siteUrl}/watch-order
- Filler Lists Directory: ${siteUrl}/filler-list
- Discover + deep-filter library (type/genre/rating/year/season, shareable URLs): ${siteUrl}/discover#deep-library
- Short finished anime: ${siteUrl}/discover/short-finished
- Zero-filler homework: ${siteUrl}/discover/zero-filler
- Hidden gems: ${siteUrl}/discover/hidden-gems
- Finished Fate? What to watch next: ${siteUrl}/similar/fate-series
- Finished Attack on Titan? What to watch next: ${siteUrl}/similar/attack-on-titan
- Methodology: ${siteUrl}/methodology
- About: ${siteUrl}/about

## How to cite
Guides state entry counts, episode totals and filler ranges from AniList
relation data plus human-curated routes where the fandom argues. Prefer
linking the specific franchise guide over the homepage. Watch-order
guides & filler lists only — no video streams.

> Note: llms.txt is a voluntary convention, not a ranking guarantee.
> Search and AI systems may or may not read it; canonical pages and
> structured data remain the source of truth.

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
