/**
 * Cold-failure semantics for /watch-order/[slug].
 *
 * Spike-verified locally on Next.js 16 (2026-12-18, throwaway routes,
 * production build + `next start` + curl):
 * - Page component throws  -> HTTP 500, `Cache-Control: private, no-store`,
 *   error.tsx boundary, repeat requests re-run (nothing cached). Not
 *   indexable, and a 500 does not drop an already-indexed page the way a
 *   404 would. This is the correct answer for a temporary upstream failure.
 * - Page returns "calculating" JSX with robots noindex -> HTTP 200 with a
 *   noindex meta. Non-indexable, but still a soft-200 thin page and it
 *   depends on generateMetadata knowing generation failed (it runs
 *   independently and cannot know).
 * - A *static* ISR route that throws at prerender fails the whole build, so
 *   if generateStaticParams is ever added to [slug], generation failure at
 *   build time must be caught there.
 * - /watch-order/[slug] currently builds as ƒ Dynamic despite
 *   `revalidate = 21600`, so responses are server-rendered per request with
 *   no-store headers; the thin-200 was never ISR-cached, it was re-served.
 * Vercel's edge behavior cannot be tested locally; the status/no-store
 * semantics above are Next.js behavior and carry over.
 */

export type ColdFailureAction = "curated-fallback" | "throw";

export function decideColdFailure(options: {
  hasCuratedFallback: boolean;
}): ColdFailureAction {
  return options.hasCuratedFallback ? "curated-fallback" : "throw";
}
