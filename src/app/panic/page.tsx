import type { Metadata } from "next";
import Link from "next/link";
import { getNews } from "@/lib/news";
import { getFranchiseBySlug } from "@/lib/seo/franchises";
import { findCuratedFranchise } from "@/lib/knowledge/curated-franchises";
import { buildFillerShameTable } from "@/lib/charts/filler-shame";
import { buildPanicEntries, panicCardPath, panicSharePath, parsePanicLevel, panicLevelLabel } from "@/lib/panic";
import { ShareBar } from "@/components/ShareBar";
export const revalidate = 3600;
const title = "Sequel Panic Room — Catch-Up Deadlines";
const description = "Renewal news matched to our guides, with honest premiere dates (TBA when coverage states none) and casual / grind / no-sleep catch-up tiers.";
/** Share URLs encode slug+level; OG image is that entry's panic card.
 *  Invalid slug/level falls back to the generic room card. */
export async function generateMetadata({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }): Promise<Metadata> {
  const sp = await searchParams;
  const slug = typeof sp.slug === "string" ? sp.slug : "";
  const level = parsePanicLevel(typeof sp.level === "string" ? sp.level : null);
  const franchise = slug ? getFranchiseBySlug(slug) : undefined;
  const og = franchise && level ? panicCardPath(slug, level) : "/api/chart-card?view=panic";
  const label = level ? panicLevelLabel(level) : null;
  const shareTitle = franchise && level
    ? `${franchise.name} sequel panic${label ? ` level: ${label}` : " — level unrated, episode total unknown"}`
    : title;
  return { title: shareTitle, description, alternates: { canonical: "/panic" },
    openGraph: { title: shareTitle, description, images: [{ url: og, width: 1600, height: 900, alt: "Sequel Panic Room card" }] },
    twitter: { card: "summary_large_image", title: shareTitle, description, images: [og] } };
}

export default function PanicPage() {
  const { items, generatedAt } = getNews();
  const filler = buildFillerShameTable().ranked;
  const totals: Record<string, { totalEpisodes: number; fillerEpisodes: number }> = {};
  for (const slug of new Set(items.map((i) => i.franchiseSlug).filter(Boolean) as string[])) {
    const franchise = getFranchiseBySlug(slug);
    if (!franchise) continue;
    const curated = findCuratedFranchise(franchise.name);
    const eps = curated?.paths[0]?.groups.flatMap((g) => g.entries)
      .reduce((sum, e) => sum + (e.episodes || 0), 0) ?? 0;
    const shame = filler.find((r) => r.franchiseName.toLowerCase() === franchise.name.toLowerCase());
    const total = eps > 0 ? eps : shame?.totalEps ?? 0;
    if (total > 0) totals[slug] = { totalEpisodes: total, fillerEpisodes: shame?.fillerEps ?? 0 };
  }
  const entries = buildPanicEntries(items, (slug) => getFranchiseBySlug(slug)?.name ?? null, totals);
  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6">
      <p className="text-xs font-black uppercase tracking-[0.25em] text-red-400">Sequel Panic Room</p>
      <h1 className="mt-1 text-4xl font-black text-white">A sequel got announced. Now what?</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-400">
        Only renewal stories matched to a guide we own enter this room. Countdowns appear only when coverage
        states a premiere date — otherwise TBA, honestly. Tiers use our catch-up math at 24 minutes per episode,
        filler skipped where our arc maps mark it skippable.
        {generatedAt ? ` News feed updated ${generatedAt.slice(0, 10)}.` : ""}
      </p>
      {entries.length === 0 ? (
        <section className="mt-8 rounded-3xl border border-emerald-400/30 bg-emerald-400/5 p-6">
          <h2 className="text-2xl font-black text-white">Panic level: calm. No matched renewals right now.</h2>
          <p className="mt-2 text-sm leading-6 text-zinc-400">
            The current news feed carries no renewal story matched to one of our franchise guides, so there is
            no deadline to panic about — and we will not manufacture one. When a matched renewal lands, this room
            fills itself from the hourly news feed.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/news" className="inline-flex min-h-[44px] items-center rounded-full bg-amber-400 px-4 text-sm font-black text-black">Read the news wire →</Link>
            <Link href="/passport" className="inline-flex min-h-[44px] items-center rounded-full border border-white/15 px-4 text-sm font-bold text-zinc-200">Check your passport stamps</Link>
          </div>
        </section>
      ) : (
        <div className="mt-8 space-y-6">
          {entries.map((e) => (
            <article key={e.slug} className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 sm:p-7">
              {panicLevelLabel(e.level) && <p className="text-[11px] font-black uppercase tracking-[0.2em] text-red-300">Panic level: {panicLevelLabel(e.level)}</p>}
              <h2 className="mt-1 text-2xl font-black text-white">{e.title}</h2>
              <a href={e.url} target="_blank" rel="noopener noreferrer" className="mt-1 block text-sm font-bold text-amber-300 hover:text-amber-200">{e.headline}</a>
              <p className="mt-1 text-xs text-zinc-500">{e.source} · {e.publishedAt.slice(0, 10)}</p>
              <p className="mt-3 text-sm text-zinc-300">
                {e.premiereDate && e.daysLeft !== null
                  ? <>Premiere <strong>{e.premiereDate}</strong> — <strong>{e.daysLeft} days</strong> left. <span className="text-zinc-500">{e.premiereLabel}.</span></>
                  : <>Premiere date <strong>TBA</strong> — coverage states no date, so no countdown is shown.</>}
              </p>
              <p className="mt-1 text-sm text-zinc-400">{e.levelText}</p>
              {e.totalEpisodes !== null && e.hours !== null ? (
                <>
                  <p className="mt-2 text-sm text-zinc-400">Catch-up load: {e.totalEpisodes} episodes in our guide data{e.fillerEpisodes > 0 ? `, ${e.fillerEpisodes} skippable filler` : ""} ≈ {e.hours}h after filler skip.</p>
                  <div className="mt-4 grid gap-3 sm:grid-cols-3">
                    {e.tiers.map((t) => (
                      <div key={t.id} className="rounded-2xl border border-white/10 p-4">
                        <p className="font-black text-white">{t.label}</p>
                        <p className="mt-1 text-2xl font-black text-amber-300">{t.epsPerDay}<span className="text-sm text-zinc-400"> eps/day</span></p>
                        <p className="text-sm text-zinc-400">{t.daysNeeded} days to finish. {t.note}</p>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <p className="mt-2 text-sm text-zinc-400">Episode total is not in our curated data for this franchise, so tier math is withheld rather than guessed. The guide still has the route.</p>
              )}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={panicCardPath(e.slug, e.level)} alt={`${e.title} panic card`} className="mt-5 w-full rounded-2xl border border-white/10" loading="lazy" />
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <Link href={`/watch-order/${e.slug}`} className="inline-flex min-h-[44px] items-center rounded-full bg-amber-400 px-4 text-sm font-black text-black">Start the catch-up →</Link>
                <a href={panicCardPath(e.slug, e.level)} download={`${e.slug}-panic.png`} className="inline-flex min-h-[44px] items-center rounded-full border border-white/15 px-4 text-sm font-bold text-zinc-200">Download PNG</a>
                <ShareBar title={`${e.title} sequel panic${panicLevelLabel(e.level) ? ` level: ${panicLevelLabel(e.level)}` : " — level unrated, episode total unknown"}`} url={`https://aniwatchorder.cc${panicSharePath(e.slug, e.level)}`} />
              </div>
            </article>
          ))}
        </div>
      )}
      <nav aria-label="More" className="mt-10 flex flex-wrap gap-2">
        {[["/news", "News wire"], ["/court", "⚖️ Order Court"], ["/passport", "🛂 Anime Passport"]].map(([href, label]) => (
          <Link key={href} href={href} className="inline-flex min-h-[44px] items-center rounded-full border border-white/15 px-4 text-sm font-bold text-zinc-200 hover:border-amber-400/60">{label}</Link>
        ))}
      </nav>
    </main>
  );
}
