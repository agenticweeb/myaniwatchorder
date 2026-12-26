import type { Metadata } from "next";
import { CATEGORY_LABELS, getNews, groupByDay } from "@/lib/news";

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

export default function NewsPage() {
  const { generatedAt, items } = getNews();
  const groups = groupByDay(items);
  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-4xl font-black text-white">Anime News</h1>
      <p className="mt-2 text-sm text-zinc-400">
        Announcements, trailers, renewals and delays — headlines credited to
        their source, updated hourly. Watch orders and filler math live on the
        guides; news tells you what to queue next.
        {generatedAt ? ` Last updated ${generatedAt.slice(0, 16).replace("T", " ")} UTC.` : ""}
      </p>
      {items.length === 0 ? (
        <p className="mt-8 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-200">
          News feed is collecting its first batch. Check back within the hour.
        </p>
      ) : (
        groups.map(({ day, items: dayItems }) => (
          <section key={day} className="mt-10">
            <h2 className="text-xl font-black text-white">{day}</h2>
            <ul className="mt-3 divide-y divide-white/[0.06]">
              {dayItems.map((item) => (
                <li key={item.id} className="py-4">
                  <span className="rounded-full border border-amber-400/40 px-2 py-0.5 text-xs font-bold text-amber-300">
                    {CATEGORY_LABELS[item.category] ?? "News"}
                  </span>
                  <a href={item.url} target="_blank" rel="noopener noreferrer"
                     className="mt-2 block text-lg font-bold text-white hover:text-amber-300">
                    {item.title}
                  </a>
                  {item.summary ? <p className="mt-1 text-sm text-zinc-400">{item.summary}</p> : null}
                  <p className="mt-1 text-xs text-zinc-500">
                    via {item.source} · {item.publishedAt.slice(11, 16)} UTC
                  </p>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </main>
  );
}
