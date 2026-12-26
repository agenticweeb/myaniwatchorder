import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Safety margin only: the primary fix is the 25s per-page build deadline
  // + skipped AI + capped AniList retries during prerender (PR #16 preview
  // failed when pages exceeded the default 60s). 120s absorbs a slow
  // curated/shell render on a cold build machine without masking hangs —
  // the deadline still bounds generation itself.
  staticPageGenerationTimeout: 120,
  poweredByHeader: false,
  // Consolidate all legacy domains onto the custom domain (301 = pass authority).
  // Without this, the old vercel.app URLs serve duplicate content and whatever
  // signals they earned never transfer to aniwatchorder.cc.
  async redirects() {
    const legacyHosts = [
      "chronoflow-zeta.vercel.app",
      "myaniwatchorder-zeta.vercel.app",
    ];
    return legacyHosts.map((host) => ({
      source: "/:path*",
      // Next's RouteHas type: host conditions take ONLY `value` — no `key`.
      // (key exists for header/cookie/query condition types, not host.)
      has: [{ type: "host", value: host }],
      destination: "https://aniwatchorder.cc/:path*",
      permanent: true,
    }));
  },
  images: {
    // FIX: Bypass Next.js Image Optimizer to prevent Cloudflare 403 errors on AniList images
    unoptimized: true,
    remotePatterns: [
      { protocol: "https", hostname: "cdn.myanimelist.net" },
      { protocol: "https", hostname: "s4.anilist.co" },
      { protocol: "https", hostname: "media.kitsu.app" },
    ],
  },
  experimental: {
    // Keep server action body size modest — watch-order payloads are small JSON
    serverActions: {
      bodySizeLimit: "2mb",
    },
  },
  async headers() {
    const csp = [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' https://www.clarity.ms https://*.clarity.ms",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https://s4.anilist.co https://cdn.myanimelist.net https://media.kitsu.app https://img.youtube.com https://i.ytimg.com https://a.storyblok.com https://animecorner.me https://www.animenewsnetwork.com https://*.clarity.ms",
      "font-src 'self' data:",
      "connect-src 'self' https://graphql.anilist.co https://api.jikan.moe https://*.supabase.co https://*.clarity.ms https://www.clarity.ms",
      "frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
      "upgrade-insecure-requests",
    ].join("; ");

    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
