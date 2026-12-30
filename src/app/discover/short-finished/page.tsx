import type { Metadata } from "next";
import { PicksPage, PICKS_CLUSTER } from "@/components/PicksPage";
import { loadLibraryPool } from "@/lib/library-pool";
import { dedupePicks } from "@/lib/discover-library";

export const revalidate = 3600;
const title = "Short Finished Anime to Binge This Weekend";
const description = "Finished anime movies and TV shorts rated 75%+ on AniList — complete stories, no waiting for next season, ranked by score. What to watch next when you want an ending.";
export const metadata: Metadata = { title, description, alternates: { canonical: "/discover/short-finished" },
  openGraph: { title, description, images: [{ url: "/api/chart-card?view=non-sequel", width: 1600, height: 900 }] }, twitter: { card: "summary_large_image", title, description, images: ["/api/chart-card?view=non-sequel"] } };

export default async function ShortFinishedPage() {
  const pool = await loadLibraryPool();
  const picks = dedupePicks(pool
    .filter((e) => e.status === "FINISHED" && !e.hasPrequel && (e.format === "MOVIE" || e.format === "TV_SHORT" || (e.episodes != null && e.episodes <= 13)) && (e.score ?? 0) >= 75 && e.popularity >= 5000)
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0) || b.popularity - a.popularity), 24);
  const top = picks[0];
  return (
    <PicksPage
      kicker="Discover · short & finished"
      h1="Short finished anime you can actually complete this weekend"
      answer={`Start with ${top?.title ?? "the top pick below"} (${top?.score ?? "—"}% on AniList): a complete, finished story with no sequel debt and no filler homework. Every pick here is finished, standalone and short (movie, TV short or ≤13 episodes where counted), rated 75% or higher, ranked by score, so one sitting gets you a real ending instead of another cliffhanger.`}
      picksHeading="What should I watch next if I want something short and finished?"
      picks={picks}
      canonicalPath="/discover/short-finished"
      cluster={PICKS_CLUSTER}
      faqs={[
        { q: "What counts as short and finished here?",
          a: "Movies and TV shorts only — formats that end in one sitting or a handful of short episodes — filtered to AniList scores of 75%+ with a real audience. No ongoing series, no season-two waiting room." },
        { q: "I finished a big series, what do I watch next?",
          a: "Pick by mood from the cards above, or use the deep-filter library on Discover to narrow by genre, year and rating across the full catalogue. For a franchise with a confusing order, the watch-order guides settle the sequence first." },
        { q: "Are these dubbed or subbed?",
          a: "Availability varies by region and platform, and this site does not stream video. Check the AniList page on each card for format details, then your usual service for audio options." },
      ]}
    />
  );
}
