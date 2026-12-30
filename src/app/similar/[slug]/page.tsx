import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PicksPage, PICKS_CLUSTER } from "@/components/PicksPage";
import { loadLibraryPool } from "@/lib/library-pool";
import { similarEntries } from "@/lib/discover-library";
import { getFranchiseBySlug } from "@/lib/seo/franchises";

/** Indexable finished-next pages for top franchises whose seed
 *  entry exists in the snapshot/archive pool (real genres, real
 *  neighbours — never invented similarity). */
export const SIMILAR_SLUGS = [
  "fate-series", "steins-gate", "attack-on-titan", "demon-slayer",
  "jujutsu-kaisen", "chainsaw-man", "hunter-x-hunter", "vinland-saga",
  "mushoku-tensei", "cyberpunk-edgerunners", "jojo-bizarre-adventure",
  "my-hero-academia",
] as const;

export const dynamicParams = false;
export const revalidate = 3600;

export function generateStaticParams() {
  return SIMILAR_SLUGS.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const franchise = getFranchiseBySlug(slug);
  if (!franchise) return {};
  const title = `Finished ${franchise.name}? What to Watch Next`;
  const description = `Anime like ${franchise.name}, ranked by shared genres and AniList score — what to watch next after finishing it, plus the spoiler-safe watch order if you are starting over.`;
  return { title, description, alternates: { canonical: `/similar/${slug}` },
    openGraph: { title, description, images: [{ url: `/api/chart-card?view=guide&slug=${slug}`, width: 1600, height: 900 }] }, twitter: { card: "summary_large_image", title, description, images: [`/api/chart-card?view=guide&slug=${slug}`] } };
}

export default async function SimilarPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const franchise = getFranchiseBySlug(slug);
  if (!franchise || !(SIMILAR_SLUGS as readonly string[]).includes(slug)) notFound();
  const pool = await loadLibraryPool();
  const seed = pool.find((e) => e.anilistId === franchise.anilistId);
  if (!seed) notFound();
  const picks = similarEntries(pool, seed.genres, new Set([seed.anilistId]), 24, seed)
    .filter((e) => (e.score ?? 0) >= 70);
  const top = picks[0];
  const genreLine = seed.genres.slice(0, 3).join(", ");
  return (
    <PicksPage
      kicker={`Similar to ${franchise.name}`}
      h1={`Finished ${franchise.name}? Watch these next`}
      answer={`Start with ${top?.title ?? "the top pick below"} (${top?.score ?? "—"}% on AniList): it shares ${franchise.name}'s ${genreLine} DNA and scores highest among its genre neighbours in our snapshot pool. Same-franchise entries and sequels are excluded — no answering "watch Season 2". Picks rank by shared genres first, then score, each card naming why it is here.`}
      picksHeading={`What anime are similar to ${franchise.name}?`}
      picks={picks}
      canonicalPath={`/similar/${slug}`}
      cluster={[[`${franchise.name} watch order`, `/watch-order/${slug}`], ...PICKS_CLUSTER]}
      faqs={[
        { q: `I just finished ${franchise.name}, what should I watch next?`,
          a: `The top card above is the closest genre match with the strongest score. If you want the same feeling shorter, filter the deep-filter library by ${seed.genres[0] ?? "genre"} and movie format; if you want another long commitment, sort by popularity instead.` },
        { q: `What order do I watch ${franchise.name} in if I rewatch it?`,
          a: `Use the ${franchise.name} watch-order guide linked above: entries are tagged Essential, Recommended, Optional or Skip, with filler ranges marked, so a rewatch can refuse the padding and keep every reveal in sequence.` },
        { q: "How are these similar picks chosen?",
          a: "Shared AniList genres with the seed title, weighted by overlap count, then audience score. No hand-waved vibes: if a pick is here, its genre tags genuinely intersect and its score clears 70%." },
      ]}
    />
  );
}
