/** Shared shell for indexable picks pages (similar-to, short &
 *  finished, zero-filler, hidden gems): answer-first block,
 *  question H2s, ranked cards, FAQ + ItemList JSON-LD, internal
 *  link cluster. Server component — crawlable HTML, no JS needed. */
import Link from "next/link";
import { lengthLabel, type LibraryEntry } from "@/lib/discover-library";
import { WatchlistButton } from "@/components/WatchlistButton";
import { faqSchema, itemListSchema } from "@/lib/seo/answers";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://aniwatchorder.cc";

export interface PicksPageProps {
  kicker: string;
  h1: string;
  /** 40-60 word direct answer, rendered first. */
  answer: string;
  picksHeading: string;
  picks: LibraryEntry[];
  faqs: { q: string; a: string }[];
  /** Internal link cluster: [label, href] */
  cluster: [string, string][];
  canonicalPath: string;
}

export function PicksPage({ kicker, h1, answer, picksHeading, picks, faqs, cluster, canonicalPath }: PicksPageProps) {
  const url = `${SITE}${canonicalPath}`;
  const listItems = picks.map((p) => ({
    name: p.title,
    url: p.guideSlug ? `${SITE}/watch-order/${p.guideSlug}` : `https://anilist.co/anime/${p.anilistId}`,
  }));
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema(faqs)) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListSchema(h1, url, listItems)) }} />
      <p className="issue-header text-[#e63b2e]">{kicker}</p>
      <h1 className="page-title mt-2 tracking-tight text-[#f2ead9]">{h1}</h1>
      <section aria-label="Direct answer" className="mt-5 max-w-3xl rounded-lg border-2 border-[#f2ead9]/25 bg-white/[0.03] p-5">
        <p className="text-base leading-7 text-zinc-200">{answer}</p>
      </section>

      <h2 className="section-title mt-12 text-white">{picksHeading}</h2>
      <ol className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {picks.map((p, i) => {
          const href = p.guideSlug ? `/watch-order/${p.guideSlug}` : `https://anilist.co/anime/${p.anilistId}`;
          const external = !p.guideSlug;
          return (
            <li key={p.anilistId} className="card-surface">
              <a href={href} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})} className="block">
                {p.coverImage ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.coverImage} alt={`${p.title} cover`} loading="lazy" decoding="async" className="aspect-[3/4] w-full object-cover" />
                ) : (
                  <div aria-hidden className="flex aspect-[3/4] items-center justify-center bg-[#141318] text-3xl font-black text-zinc-500">{p.title.slice(0, 1)}</div>
                )}
              </a>
              <div className="p-3">
                <p className="font-mono text-xs font-black text-zinc-300">#{i + 1} · {p.score ?? "—"}%{p.seasonYear ? ` · ${p.seasonYear}` : ""}</p>
                <a href={href} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                  className="mt-0.5 line-clamp-2 block text-sm font-bold leading-snug text-white">{p.title}</a>
                <p className="mt-0.5 line-clamp-1 text-xs font-bold text-zinc-500">{p.genres.slice(0, 3).join(" / ")}</p>
                <p className="mt-0.5 font-mono text-xs font-bold text-zinc-400">{lengthLabel(p)}{p.status === "FINISHED" ? " · Finished" : p.status === "RELEASING" ? " · Airing" : ""}</p>
                {p.why ? <p className="mt-1 text-xs leading-5 text-zinc-400">{p.why}</p> : null}
                <div className="mt-2"><WatchlistButton slug={p.guideSlug ?? p.slug} anilistId={p.anilistId} title={p.title} coverImage={p.coverImage ?? undefined} /></div>
              </div>
            </li>
          );
        })}
      </ol>

      <section aria-label="Frequently asked questions" className="mt-14 max-w-3xl">
        {faqs.map(({ q, a }) => (
          <div key={q} className="border-t border-white/10 py-5">
            <h2 className="text-xl font-bold text-white">{q}</h2>
            <p className="mt-2 text-sm leading-6 text-zinc-400">{a}</p>
          </div>
        ))}
      </section>

      <nav aria-label="Keep digging" className="mt-10 flex flex-wrap gap-2">
        {cluster.map(([label, href]) => (
          <Link key={href} href={href}
            className="inline-flex min-h-[44px] items-center rounded-md border-2 border-white/20 px-4 font-mono text-xs font-bold uppercase tracking-wide text-zinc-200 hover:border-white/50">
            {label}
          </Link>
        ))}
      </nav>
      <p className="mt-8 text-xs text-zinc-500">
        Scores and popularity from AniList snapshots; rankings update as new snapshots land.
        Watch-order guides &amp; filler lists only — no video streams.
      </p>
    </main>
  );
}

export const PICKS_CLUSTER: [string, string][] = [
  ["Deep-filter library", "/discover#deep-library"],
  ["Short & finished", "/discover/short-finished"],
  ["Zero-filler homework", "/discover/zero-filler"],
  ["Hidden gems", "/discover/hidden-gems"],
  ["All watch orders", "/watch-order"],
  ["Filler lists", "/filler-list"],
];
