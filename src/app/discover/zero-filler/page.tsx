import type { Metadata } from "next";
import { PicksPage, PICKS_CLUSTER } from "@/components/PicksPage";
import { loadLibraryPool } from "@/lib/library-pool";
import { dedupePicks } from "@/lib/discover-library";

export const revalidate = 3600;
const title = "Zero-Filler Anime: No Filler Homework, Just the Story";
const description = "Standalone anime movies and shorts with zero filler arcs to skip — no filler list needed because there is nothing to skip. Ranked by AniList score.";
export const metadata: Metadata = { title, description, alternates: { canonical: "/discover/zero-filler" },
  openGraph: { title, description, images: [{ url: "/api/chart-card?view=filler-shame", width: 1600, height: 900 }] }, twitter: { card: "summary_large_image", title, description, images: ["/api/chart-card?view=filler-shame"] } };

export default async function ZeroFillerPage() {
  const pool = await loadLibraryPool();
  // Positioning vs short-finished: not length — zero filler homework.
  // Standalone finished stories only; sequels carry franchise homework.
  const picks = dedupePicks(pool
    .filter((e) => e.status === "FINISHED" && !e.hasPrequel && (e.format === "MOVIE" || e.format === "TV_SHORT" || e.format === "ONA") && (e.score ?? 0) >= 78 && e.popularity >= 10000)
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0) || b.popularity - a.popularity), 24);
  const top = picks[0];
  return (
    <PicksPage
      kicker="Discover · zero filler homework"
      h1="Zero-filler anime: nothing to skip, ever"
      answer={`The honest zero-filler list is standalone stories: ${top?.title ?? "the top pick"} (${top?.score ?? "—"}%) and everything below is a movie, short or web series with no filler arcs, so no filler list is needed at all. Long-running franchises are different — for those, use our episode-level filler lists and skip with receipts.`}
      picksHeading="Which anime have no filler at all?"
      picks={picks}
      canonicalPath="/discover/zero-filler"
      cluster={PICKS_CLUSTER}
      faqs={[
        { q: "Does zero filler mean these shows have no filler episodes?",
          a: "Yes, by construction: single movies, TV shorts and standalone web series have no anime-original filler arcs to skip. We do not crown long-running series 0% filler unless the episode map is verified — unverified maps stay labelled that way on their filler pages." },
        { q: "What about One Piece, Naruto or Bleach filler?",
          a: "Those have real filler and real skip lists. One Piece has 94 filler episodes (8.0%) among its 1,168 checked episodes, with 83 safely skippable (7.1%) and 1,085 core and recommended; episodes 1,169–1,180 have aired but are unchecked; Naruto, Shippuden, Bleach and Conan each have episode-level maps on this site showing exactly which ranges to refuse." },
        { q: "How do I skip filler without missing canon?",
          a: "Open the franchise filler list, follow the Essential and Recommended tiers, and treat Optional as taste. The watch-order guide for the same franchise shows where movies and OVAs slot in without spoilers." },
      ]}
    />
  );
}
