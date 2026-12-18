import type { MetadataRoute } from 'next';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://aniwatchorder.cc';

// Owner decision (2026-12-18): allow BOTH AI search/citation bots and
// model-training bots for maximum discovery and future model recall.
// They are grouped and commented separately so the policy is explicit
// and either group can be flipped to disallow in one edit.
// See docs/RESEARCH_DOSSIER.md §3 for what each token does.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      // Standard search engines
      {
        userAgent: ['Googlebot', 'Bingbot', 'Applebot'],
        allow: ['/', '/api/og'],
        disallow: ['/api/'],
      },
      // AI search / citation crawlers — surface and link pages in AI answers
      {
        userAgent: [
          'OAI-SearchBot',
          'Claude-SearchBot',
          'PerplexityBot',
          'DuckAssistBot',
          'meta-webindexer',
        ],
        allow: ['/', '/api/og'],
        disallow: ['/api/'],
      },
      // AI model-training crawlers — allowed by owner decision (see above).
      // Google-Extended is a product token, not a crawler; listing it here
      // is the documented signal and does not affect Search.
      {
        userAgent: [
          'GPTBot',
          'ClaudeBot',
          'Google-Extended',
          'CCBot',
          'meta-externalagent',
        ],
        allow: ['/', '/api/og'],
        disallow: ['/api/'],
      },
      // User-triggered fetchers (ChatGPT-User, Perplexity-User generally
      // ignore robots.txt; Claude-User honors it) and everything else
      {
        userAgent: '*',
        allow: ['/', '/api/og'],
        disallow: ['/api/'],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
