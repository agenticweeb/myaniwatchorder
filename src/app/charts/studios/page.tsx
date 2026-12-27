import type { Metadata } from "next";
import { ChartTabs } from "@/components/ChartTabs";
import { ShareBar } from "@/components/ShareBar";
import { barPercent, getStudios } from "@/lib/charts/people-charts";

export const revalidate = 3600;

const title = "Studio Wars — Best Anime Studios Ranked by Fans";
const description =
  "MAPPA vs ufotable vs Wit vs Kyoto Animation: AniList studio favourites, with avg of top-scored titles beside each studio.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/charts/studios" },
  openGraph: { title, description, images: [{ url: "/api/chart-card?view=studios", width: 1600, height: 900 }] },
  twitter: { card: "summary_large_image", title, description, images: ["/api/chart-card?view=studios"] },
};

export default async function StudiosPage() {
  const chart = await getStudios();
  const items = chart.items;
  const max = items[0]?.favourites ?? 0;

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6">
      <ChartTabs current={"/charts/studios"} />

      <h1 className="page-title mt-8 font-black text-white">Studio Wars</h1>
      <p className="mt-3 text-zinc-300">
        Every fandom has a studio it would die for and one it blames for
        everything. Ranked by AniList favourites, with the avg of top-scored titles
        beside each studio — beloved and good are not
        always the same studio.
      </p>
      <p className="mt-2 text-xs text-zinc-500">
        Source: AniList studio favourites
        {chart.generatedAt ? `, snapshot ${chart.generatedAt.slice(0, 10)}` : ""}.
        Avg of top-scored titles samples each studio&apos;s main-studio
        catalogue (sample size shown) — a peak average, not a full-catalogue grade. Cover art via AniList.
      </p>

      {items.length === 0 ? (
        <p className="mt-6 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-200">
          Collecting the first snapshot. The monthly studio job has not
          landed yet, so there are no numbers here — we would rather show
          you an empty chart than invent a ranking. Check back after the
          next snapshot run.
        </p>
      ) : (
        <>
          {items.length >= 3 ? (
            <section aria-label="Top 3 podium" className="mt-10 grid grid-cols-3 items-end gap-3 sm:gap-5">
              {[items[1], items[0], items[2]].map((entry, i) => (
                <div key={entry.id} className="text-center">
                  {entry.topCover ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={entry.topCover}
                      alt={`${entry.topTitle} cover`}
                      className={`mx-auto w-full rounded-2xl object-cover ${i === 1 ? "aspect-[3/4.4] ring-2 ring-amber-400" : "aspect-[3/4]"}`}
                    />
                  ) : (
                    <div aria-hidden className={`mx-auto flex w-full items-center justify-center rounded-2xl bg-[#141318] text-3xl font-black text-amber-400/70 ${i === 1 ? "aspect-[3/4.4]" : "aspect-[3/4]"}`}>
                      {entry.name.slice(0, 1)}
                    </div>
                  )}
                  <p className="mt-3 text-2xl">{["🥈", "🥇", "🥉"][i]}</p>
                  <p className="mt-1 line-clamp-2 text-sm font-black text-white sm:text-base">{entry.name}</p>
                  <p className="text-sm font-bold text-amber-400">
                    {entry.favourites.toLocaleString()} favourites
                    {entry.avgScore != null ? ` · ${entry.avgScore}% avg of top-scored titles` : ""}
                  </p>
                  {entry.topTitle ? (
                    <p className="line-clamp-1 text-xs text-zinc-400">Peak: {entry.topTitle}</p>
                  ) : null}
                </div>
              ))}
            </section>
          ) : null}

          <ol className="mt-8 divide-y divide-white/[0.06]">
            {items.map((entry, idx) => (
              <li key={entry.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                <span className="w-8 text-lg font-black text-amber-400">{idx + 1}</span>
                {entry.topCover ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={entry.topCover} alt="" loading="lazy" className="h-20 w-14 shrink-0 rounded-lg object-cover" />
                ) : (
                  <span aria-hidden className="flex h-20 w-14 shrink-0 items-center justify-center rounded-lg bg-[#141318] text-lg font-black text-amber-400/70">
                    {entry.name.slice(0, 1)}
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold text-white">{entry.name}</span>
                  <span className="block text-xs text-zinc-400">
                    {entry.favourites.toLocaleString()} favourites
                    {entry.avgScore != null
                      ? ` · ${entry.avgScore}% avg of top-scored titles (top ${entry.sampledTitles} sampled)`
                      : ""}
                    {entry.topTitle ? ` · peak: ${entry.topTitle}` : ""}
                  </span>
                  <span className="mt-2 block h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-white/10" aria-hidden>
                    <span className="block h-full rounded-full bg-amber-400" style={{ width: `${barPercent(entry.favourites, max)}%` }} />
                  </span>
                </span>
              </li>
            ))}
          </ol>
        </>
      )}

      <div className="mt-12">
        <ShareBar
          title="Studio Wars — most loved anime studios, argued with numbers"
          url="https://aniwatchorder.cc/charts/studios"
          pinImage="https://aniwatchorder.cc/api/chart-card?view=studios&size=pin"
        />
      </div>
    </main>
  );
}
