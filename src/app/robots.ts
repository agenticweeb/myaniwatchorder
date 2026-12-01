import type { MetadataRoute } from 'next';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://aniwatchorder.cc';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      // Standard search engines — explicitly and unambiguously allowed
      {
        userAgent: ['Googlebot', 'Bingbot', 'Applebot'],
        allow: ['/', '/api/og'],
        disallow: ['/api/'],
      },
      // AI crawlers — allow them too if the goal is LLM/answer-engine visibility
      {
        userAgent: ['GPTBot', 'OAI-SearchBot', 'ClaudeBot', 'PerplexityBot', 'ChatGPT-User'],
        allow: ['/', '/api/og'],
        disallow: ['/api/'],
      },
      // Everything else
      {
        userAgent: '*',
        allow: ['/', '/api/og'],
        disallow: ['/api/'],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
