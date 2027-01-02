import { FeatureRail } from "@/components/FeatureRail";
import type { Metadata } from "next";
import Link from "next/link";
import { WatchlistButton } from "@/components/WatchlistButton";
import { ShareBar } from "@/components/ShareBar";
import {
  CATEGORY_LABELS, CATEGORY_STYLES, SOURCE_BADGES, availableCategories, dayLabel,
  fanTake, getNews, groupByDay, pickHero, relativeTime, sortNews,
  type NewsCategory, type NewsItem, type NewsSort,
} from "@/lib/news";
import { issueNumber, primaryChartYear } from "@/lib/dynamic-date";

export const revalidate = 3600;

const title = "Anime News — Announcements, Trailers, New Seasons";
const description =
  "Latest anime news from Anime News Network, Crunchyroll, MyAnimeList and Anime Corner: announcements, trailers, renewals, delays. Headlines with source credit, updated hourly.";
export const metadata: Metadata = {
  title, description,
  alternates: { canonical: "/news" },
  openGraph: { title, description, images: [{ url: `/api/chart-card?year=${primaryChartYear()}&view=top-rated`, width: 1600, height: 900 }] },
  twitter: { card: "summary_large_image", title, description, images: [`/api/chart-card?year=${primaryChartYear()}&view=top-rated`] },
};

/** Single source badge, at card top beside the category chip. */
function Chip({ item }: { item: NewsItem }) {
  return (
    <span className="flex flex-wrap items-center gap-2">
      <span className={`inline-block rounded-full border px-2 py-0.5 text-xs font-black uppercase tracking-wide ${CATEGORY_STYLES[item.category] ?? CATEGORY_STYLES.other}`}>
        {CATEGORY_LABELS[item.category] ?? "News"}
      </span>
      <span className="rounded bg-white/10 px-1.5 text-zinc-200 py-0.5 text-xs font-black uppercase tracking-wide ">
        {SOURCE_BADGES[item.source] ?? item.source}
      </span>
      <span className="text-xs font-bold text-zinc-400">{item.source} · {relativeTime(item.publishedAt)}</span>
      {(item.clusterCount ?? 1) > 1 ? (
        <span className="text-xs font-bold text-zinc-500">+{(item.clusterCount ?? 1) - 1} more report{(item.clusterCount ?? 1) > 2 ? "s" : ""}</span>
      ) : null}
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
      <span className="text-sm font-black uppercase tracking-widest text-zinc-400">
        Anime News
      </span>
    </div>
  );
}

function CardFooter({ item }: { item: NewsItem }) {
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      {item.franchiseSlug ? (
        <>
          <Link href={`/watch-order/${item.franchiseSlug}`}
            className="inline-flex min-h-[44px] items-center rounded-md bg-red-400 px-4 text-sm font-black text-black hover:bg-red-300">
            Catch up: watch order →
          </Link>
          <WatchlistButton slug={item.franchiseSlug} title={item.title} coverImage={item.image ?? undefined} />
        </>
      ) : null}
    </div>
  );
}

function NewsCard({ item }: { item: NewsItem }) {
  return (
    <article className="card-surface flex flex-col">
                    <a href={item.url} target="_blank" rel="noopener noreferrer" className="block">
                      <Thumb item={item} className="aspect-[16/9] w-full" />
                    </a>
                    <div className="flex flex-1 flex-col p-4">
                      <div><Chip item={item} /></div>
                      <a href={item.url} target="_blank" rel="noopener noreferrer"
                         className="mt-2 block text-lg font-bold leading-snug text-white hover:text-white">
                        {item.title}
                      </a>
                      {item.summary ? <p className="mt-1 line-clamp-3 text-sm text-zinc-400">{item.summary}</p> : null}
                      {fanTake(item) ? <p className="mt-2 text-sm font-bold text-zinc-300">{fanTake(item)}</p> : null}
                      <div className="mt-auto"><CardFooter item={item} /></div>
                    </div>
                  </article>
  );
}

export default async function NewsPage({ searchParams }: { searchParams: Promise<{ cat?: string; sort?: string }> }) {
  const { cat, sort: sortParam } = await searchParams;
  const sort: NewsSort = sortParam === "date" ? "date" : "importance";
  const { generatedAt, items: all } = getNews();
  const lanes = availableCategories(all);
  const active = lanes.some((l) => l.cat === cat) ? (cat as NewsCategory) : null;
  const invalidCat = Boolean(cat) && !active;
  const filtered = active ? all.filter((i) => i.category === active) : all;
  // Importance: clustered ranked grid + hero. Date: pure chronological,
  // hero suppressed — latest first means latest first, no editorial lift.
  const { hero, rest } = sort === "importance" ? pickHero(filtered) : { hero: null, rest: filtered };
  const ranked = sort === "importance" ? rest : null;
  const groups = sort === "date" ? groupByDay(sortNews(rest, "date")) : [];
  const items = filtered;
  const hrefFor = (c: NewsCategory | null, so: NewsSort) => {
    const q = new URLSearchParams();
    if (c) q.set("cat", c);
    if (so === "date") q.set("sort", "date");
    const qs = q.toString();
    return qs ? `/news?${qs}` : "/news";
  };

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6">
      <p className="issue-header text-[#e63b2e]">Issue #{issueNumber()} — The wire</p>
      <h1 className="page-title mt-2 tracking-tight text-[#f2ead9] sm:">Anime News</h1>
      <p className="mt-2 max-w-2xl text-sm text-zinc-400">
        New seasons, trailers, delays and records — as they break, credited
        to their source. Every story answers one question: what do you queue next?
        {generatedAt ? ` Updated ${relativeTime(generatedAt)}.` : ""}
      </p>
      <div className="mt-8"><FeatureRail /></div>
      <div className="mt-6 flex flex-wrap items-center gap-2">
        <nav aria-label="Sort news" className="flex gap-2">
          {([["importance", "🔥 Biggest first"], ["date", "🕐 Latest first"]] as [NewsSort, string][]).map(([so, label]) => (
            <Link key={so} href={hrefFor(active, so)} aria-current={sort === so ? "page" : undefined}
              className={`inline-flex min-h-[44px] items-center rounded-md border px-4 text-sm font-black transition-colors ${
                sort === so ? "border-white bg-white text-black"
                  : "border-white/15 text-zinc-300 hover:border-white/40 hover:text-white"}`}>
              {label}
            </Link>
          ))}
        </nav>
        <span className="mx-1 hidden h-6 w-px bg-white/15 sm:block" aria-hidden />
        <nav aria-label="Filter news by category" className="flex flex-wrap gap-2">
          <Link href={hrefFor(null, sort)}
            className={`inline-flex min-h-[44px] items-center rounded-md border px-4 text-sm font-bold transition-colors ${
              active === null ? "border-white bg-white text-black"
                : "border-white/15 text-zinc-300 hover:border-white/40 hover:text-white"}`}>
            All · {all.length}
          </Link>
          {lanes.map(({ cat: c, count }) => (
            <Link key={c} href={hrefFor(c, sort)}
              className={`inline-flex min-h-[44px] items-center rounded-md border px-4 text-sm font-bold transition-colors ${
                active === c ? "border-white bg-white text-black"
                  : "border-white/15 text-zinc-300 hover:border-white/40 hover:text-white"}`}>
              {CATEGORY_LABELS[c]} · {count}
            </Link>
          ))}
        </nav>
      </div>
      {invalidCat ? (
        <p className="mt-6 rounded-lg border border-white/15 bg-white/[0.04] px-4 py-3 text-sm text-zinc-200">
          No “{cat}” lane right now — showing every story instead. Empty lanes never render.
        </p>
      ) : null}
      {items.length === 0 ? (
        <p className="mt-8 rounded-lg border border-white/15 bg-white/[0.04] px-4 py-3 text-sm text-zinc-200">
          No stories in this lane yet. Check back within the hour — the wire never sleeps long.
        </p>
      ) : (
        <>
          {hero ? (
            <article className="card-surface mt-8 grid overflow-hidden rounded-lg lg:grid-cols-2">
              <a href={hero.url} target="_blank" rel="noopener noreferrer" className="block max-h-64 overflow-hidden sm:max-h-80 lg:max-h-[420px]">
                <Thumb item={hero} className="h-full max-h-64 w-full sm:max-h-80 lg:max-h-[420px]" />
              </a>
              <div className="flex flex-col justify-center p-5 sm:p-7">
                <Chip item={hero} />
                <a href={hero.url} target="_blank" rel="noopener noreferrer"
                   className="mt-3 block text-2xl font-black leading-tight text-white hover:text-white sm:text-3xl">
                  {hero.title}
                </a>
                {hero.summary ? <p className="mt-2 text-zinc-400">{hero.summary}</p> : null}
                {fanTake(hero) ? <p className="mt-3 font-bold text-zinc-300">{fanTake(hero)}</p> : null}
                <CardFooter item={hero} />
              </div>
            </article>
          ) : null}
          {ranked ? (
            <section className="paper-band mt-12 px-4 py-10 sm:px-6" aria-label="Biggest stories first">
              <h2 className="section-title flex items-center gap-3">
                Biggest stories first<span className="h-px flex-1 bg-white/10" aria-hidden />
              </h2>
              <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {ranked.map((item) => <NewsCard key={item.id} item={item} />)}
              </div>
            </section>
          ) : null}
          {groups.map(({ day, items: dayItems }) => (
            <section key={day} className="mt-12">
              <h2 className="flex items-center gap-3 text-xl text-white">
                {dayLabel(day)}<span className="h-px flex-1 bg-white/10" aria-hidden />
              </h2>
              <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {dayItems.map((item) => (
                  <NewsCard key={item.id} item={item} />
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
