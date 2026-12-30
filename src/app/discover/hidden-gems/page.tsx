import type { Metadata } from "next";
import { PicksPage, PICKS_CLUSTER } from "@/components/PicksPage";
import { loadLibraryPool } from "@/lib/library-pool";
import { dedupePicks, sortHiddenGems } from "@/lib/discover-library";

export const revalidate = 3600;
const title = "Hidden Gem Anime: Loved by Few, Ignored by the Crowd";
const description = "Underrated anime rated 80%+ on AniList that almost nobody has listed — hidden gems ranked by score against audience size, refreshed from daily snapshots.";
export const metadata: Metadata = { title, description, alternates: { canonical: "/discover/hidden-gems" },
  openGraph: { title, description, images: [{ url: "/api/chart-card?view=hidden-gems", width: 1600, height: 900 }] }, twitter: { card: "summary_large_image", title, description, images: ["/api/chart-card?view=hidden-gems"] } };

export default async function HiddenGemsPage() {
  const pool = await loadLibraryPool();
  const picks = dedupePicks(sortHiddenGems(pool
    .filter((e) => e.status === "FINISHED" && (e.score ?? 0) >= 80 && e.popularity >= 1000 && e.popularity <= 60000)), 24);
  const top = picks[0];
  return (
    <PicksPage
      kicker="Discover · hidden gems"
      h1="Hidden gem anime almost nobody has watched yet"
      answer={`The current top gem is ${top?.title ?? "the first card below"} at ${top?.score ?? "—"}% with only ${top ? top.popularity.toLocaleString() : "a small number of"} AniList lists — loved by its few viewers, ignored by the crowd. Every pick scores 80% or higher while staying under 60,000 lists, ranked by overlooked-ness (score against audience size), so the most ignored quality rises first — not merely the highest score.`}
      picksHeading="What are some underrated anime nobody talks about?"
      picks={picks}
      canonicalPath="/discover/hidden-gems"
      cluster={PICKS_CLUSTER}
      faqs={[
        { q: "How is a hidden gem defined here?",
          a: "Score at least 80% on AniList, at least 1,000 lists so the score is real, and at most 60,000 lists so the crowd genuinely has not found it yet. The list refreshes as daily snapshots land." },
        { q: "Why do good anime stay hidden?",
          a: "No sequel hype, a quiet season, or a genre the algorithm underserves. That is exactly why score-versus-audience divergence beats raw popularity charts for finding your next obsession." },
        { q: "What should I watch after a hidden gem?",
          a: "Use the deep-filter library on Discover with the same genre and an 80%+ rating floor, or open a similar-to page for a franchise you already love and steal its neighbours." },
      ]}
    />
  );
}
