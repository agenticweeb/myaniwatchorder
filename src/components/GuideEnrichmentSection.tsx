import Link from "next/link";
import { guideEnrichment } from "@/lib/seo/guide-enrichment";
import { getNews } from "@/lib/news";
/** Data-driven enrichment for the next-5 thin guides. Renders in both the
 *  full guide and the build-phase shell so thin pages are never bare.
 *  Shell passes hasCalculator=false + showDescription=false (the shell
 *  header already prints the description; no calculator exists there). */
export function GuideEnrichmentSection({ slug, hasCalculator = true, showDescription = true }: {
  slug: string; hasCalculator?: boolean; showDescription?: boolean;
}) {
  const enrich = guideEnrichment(slug, { hasCalculator });
  if (!enrich) return null;
  const hasNews = getNews().items.some((i) => i.franchiseSlug === slug);
  return (
    <section className="mx-auto mt-12 max-w-3xl rounded-3xl border border-white/10 bg-white/[0.03] p-6" aria-label={`${enrich.name} at a glance`}>
      <div className="flex gap-5">
        {enrich.coverImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={enrich.coverImage} alt={`${enrich.name} cover`} loading="lazy" className="hidden h-40 w-28 shrink-0 rounded-xl object-cover sm:block" />
        ) : null}
        <div className="min-w-0">
          <h2 className="text-2xl font-black text-white">{enrich.name} at a glance</h2>
          {showDescription && <p className="mt-2 text-sm leading-6 text-chrono-text-muted">{enrich.description}</p>}
          <div className="mt-4 flex flex-wrap gap-2 text-xs font-bold">
            {enrich.tierLabel && <span className="rounded-full border border-amber-400/40 px-3 py-1 text-amber-300">{enrich.tierLabel}{enrich.tierTag ? ` · ${enrich.tierTag}` : ""}</span>}
            <span className="rounded-full border border-white/15 px-3 py-1 text-zinc-300">{enrich.curated ? "Curated ground-truth route" : enrich.thin ? "Thin guide — generated route, not yet human-reviewed" : "Generated route, checked against source data"}</span>
          </div>
        </div>
      </div>
      {enrich.dna && (
        <div className="mt-5 space-y-2">
          {enrich.dna.map((d) => (
            <div key={d.label} className="flex items-center gap-3 text-sm">
              <span className="w-32 shrink-0 font-semibold text-zinc-300">{d.label}</span>
              <span className="h-2 flex-1 overflow-hidden rounded-full bg-white/10"><span className="block h-full rounded-full bg-amber-400" style={{ width: `${d.value * 10}%` }} /></span>
              <span className="w-10 text-right font-black text-white">{d.value}/10</span>
            </div>
          ))}
          <p className="text-xs text-chrono-text-dim">Franchise DNA from our precomputed profiles — structure scores, not quality ratings.</p>
        </div>
      )}
      <p className="mt-4 text-sm leading-6 text-chrono-text-muted">{enrich.catchupNote}</p>
      {enrich.debateQuestion && <p className="mt-2 text-sm text-chrono-text-muted">Contested order: {enrich.debateQuestion}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        {hasNews && <Link href={enrich.newsHref} className="inline-flex min-h-[44px] items-center rounded-full border border-white/15 px-4 text-sm font-bold text-zinc-200">{enrich.name} news</Link>}
        <Link href="/panic" className="inline-flex min-h-[44px] items-center rounded-full border border-white/15 px-4 text-sm font-bold text-zinc-200">Sequel Panic Room</Link>
        <Link href="/passport" className="inline-flex min-h-[44px] items-center rounded-full border border-white/15 px-4 text-sm font-bold text-zinc-200">Stamp your passport</Link>
        {enrich.courtHref && <Link href={enrich.courtHref} className="inline-flex min-h-[44px] items-center rounded-full border border-white/15 px-4 text-sm font-bold text-zinc-200">Order Court</Link>}
      </div>
    </section>
  );
}
