import type { Metadata } from "next";
import Link from "next/link";
import { WatchlistButton } from "@/components/WatchlistButton";
import { ShareBar } from "@/components/ShareBar";
import {
  CATEGORY_LABELS, CATEGORY_STYLES, dayLabel, fanTake, getNews, groupByDay,
  pickHero, relativeTime, type NewsCategory, type NewsItem,
} from "@/lib/news";

export const revalidate = 3600;

const title = "Anime News — Announcements, Trailers, New Seasons";
const description =
  "Latest anime news from Anime News Network, Crunchyroll, MyAnimeList and Anime Corner: announcements, trailers, renewals, delays. Headlines with source credit, updated hourly.";
export const metadata: Metadata = {
  title, description,
  alternates: { canonical: "/news" },
  openGraph: { title, description, images: [{ url: "/api/chart-card?year=2026&view=top-rated", width: 1600, height: 900 }] },
  twitter: { card: "summary_large_image", title, description, images: ["/api/chart-card?year=2026&view=top-rated"] },
};

const FILTERS: { label: string; cat: NewsCategory | null }[] = [
  { label: "All", cat: null },
  { label: "Announcements", cat: "announcement" },
  { label: "Trailers", cat: "trailer" },
  { label: "New Seasons", cat: "renewal" },
  { label: "Delays", cat: "delay" },
  { label: "Records", cat: "record" },
];

function Chip({ item }: { item: NewsItem }) {
  return (
    <span className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-black uppercase tracking-wide ${CATEGORY_STYLES[item.category] ?? CATEGORY_STYLES.other}`}>
      {CATEGORY_LABELS[item.category] ?? "News"}
    </span>
  );
}

function Thumb({ item, className }: { item: NewsItem; className: string }) {
  if (item.image) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={item.image} alt="" loading="lazy" className={`${className} object-cover`} />;
  }
  return (
    <div aria-hidden className={`${className} flex items-center justify-center bg-[#141318] px-3 text-center`}>
      <span className="text-sm font-black uppercase tracking-widest text-amber-400/80">
        Anime News
      </span>
    </div>
  );
}

function CardFooter({ item }: { item: NewsItem }) {
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <span className="text-xs text-zinc-500">via {item.source} · {relativeTime(item.publishedAt)}</span>
      {item.franchiseSlug ? (
        <>
          <Link href={`/watch-order/${item.franchiseSlug}`}
            className="inline-flex min-h-[44px] items-center rounded-full bg-amber-400 px-4 text-sm font-black text-black hover:bg-amber-300">
            Catch up: watch order →
          </Link>
          <WatchlistButton slug={item.franchiseSlug} title={item.title} coverImage={item.image ?? undefined} />
        </>
      ) : null}
    </div>
  );
}

export default async function NewsPage({ searchParams }: { searchParams: Promise<{ cat?: string }> }) {
  const { cat } = await searchParams;
  const active = FILTERS.some((f) => f.cat === cat) ? (cat as NewsCategory) : null;
  const { generatedAt, items: all } = getNews();
  const items = active ? all.filter((i) => i.category === active) : all;
  const { hero, rest } = pickHero(items);
  const groups = groupByDay(rest);

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6">
      <p className="text-xs font-black uppercase tracking-[0.25em] text-amber-400">The wire</p>
      <h1 className="mt-1 text-4xl font-black text-white">Anime News</h1>
      <p className="mt-2 max-w-2xl text-sm text-zinc-400">
        New seasons, trailers, delays and records — as they break, credited
        to their source. Every story answers one question: what do you queue next?
        {generatedAt ? ` Updated ${relativeTime(generatedAt)}.` : ""}
      </p>
      <nav aria-label="Filter news by category" className="mt-6 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Link key={f.label} href={f.cat ? `/news?cat=${f.cat}` : "/news"}
            className={`inline-flex min-h-[44px] items-center rounded-full border px-4 text-sm font-bold transition-colors ${
              active === f.cat ? "border-amber-400 bg-amber-400 text-black"
                : "border-white/15 text-zinc-300 hover:border-amber-400/50 hover:text-white"}`}>
            {f.label}
          </Link>
        ))}
      </nav>
      {items.length === 0 ? (
        <p className="mt-8 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-200">
          No stories in this lane yet. Check back within the hour — the wire never sleeps long.
        </p>
      ) : (
        <>
          {hero ? (
            <article className="mt-8 overflow-hidden rounded-3xl border border-white/10 bg-white/[0.03]">
              <a href={hero.url} target="_blank" rel="noopener noreferrer" className="block">
                <Thumb item={hero} className="aspect-[16/8] w-full" />
              </a>
              <div className="p-5 sm:p-7">
                <Chip item={hero} />
                <a href={hero.url} target="_blank" rel="noopener noreferrer"
                   className="mt-3 block text-2xl font-black leading-tight text-white hover:text-amber-300 sm:text-3xl">
                  {hero.title}
                </a>
                {hero.summary ? <p className="mt-2 text-zinc-400">{hero.summary}</p> : null}
                <p className="mt-3 font-bold text-amber-300">{fanTake(hero)}</p>
                <CardFooter item={hero} />
              </div>
            </article>
          ) : null}
          {groups.map(({ day, items: dayItems }) => (
            <section key={day} className="mt-12">
              <h2 className="flex items-center gap-3 text-xl font-black text-white">
                {dayLabel(day)}<span className="h-px flex-1 bg-white/10" aria-hidden />
              </h2>
              <div className="mt-5 grid gap-5 sm:grid-cols-2">
                {dayItems.map((item) => (
                  <article key={item.id}
                    className="flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] transition-colors hover:border-amber-400/40">
                    <a href={item.url} target="_blank" rel="noopener noreferrer" className="block">
                      <Thumb item={item} className="aspect-[16/9] w-full" />
                    </a>
                    <div className="flex flex-1 flex-col p-4">
                      <div><Chip item={item} /></div>
                      <a href={item.url} target="_blank" rel="noopener noreferrer"
                         className="mt-2 block text-lg font-bold leading-snug text-white hover:text-amber-300">
                        {item.title}
                      </a>
                      {item.summary ? <p className="mt-1 line-clamp-3 text-sm text-zinc-400">{item.summary}</p> : null}
                      <p className="mt-2 text-sm font-bold text-amber-300">{fanTake(item)}</p>
                      <div className="mt-auto"><CardFooter item={item} /></div>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ))}
        </>
      )}
      <div className="mt-12"><ShareBar title="Anime news, fresh off the wire — MyAniWatchOrder" url="https://aniwatchorder.cc/news" /></div>
      <p className="mt-8 text-xs text-zinc-600">
        Headlines and images belong to their sources (Anime News Network,
        Crunchyroll News, MyAnimeList, Anime Corner). We link, credit, and
        never repost full articles.
      </p>
    </main>
  );
}
