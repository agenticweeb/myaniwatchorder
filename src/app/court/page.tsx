import type { Metadata } from "next";
import Link from "next/link";
import { CourtClient } from "@/components/CourtClient";
import { allTrials, courtCardPath, verdictLabel } from "@/lib/court";
export const revalidate = 3600;
const title = "Order Court — Fate, Monogatari, Gundam, Steins;Gate on Trial";
const description = "Four contested watch orders tried with evidence cards: prosecution vs defense from our order-debate data. Rule locally, stamp your verdict card, fight on Discord.";
/** Share URLs encode slug+camp; OG image is that verdict's stamp card.
 *  Invalid slug/camp falls back to the default Fate card. */
export async function generateMetadata({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }): Promise<Metadata> {
  const sp = await searchParams;
  const slug = typeof sp.slug === "string" ? sp.slug : "";
  const camp = typeof sp.camp === "string" ? sp.camp : "";
  const trial = allTrials().find((t) => t.slug === slug);
  const label = trial ? verdictLabel(trial, camp) : null;
  const og = trial && label ? courtCardPath(slug, camp) : "/api/chart-card?view=court&slug=fate-series&camp=ubw-first";
  const shareTitle = trial && label ? `Order Court verdict on ${trial.franchise}: ${label}` : title;
  return { title: shareTitle, description, alternates: { canonical: "/court" },
    openGraph: { title: shareTitle, description, images: [{ url: og, width: 1600, height: 900, alt: "Order Court verdict stamp card" }] },
    twitter: { card: "summary_large_image", title: shareTitle, description, images: [og] } };
}
export default function CourtPage() {
  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6">
      <p className="text-xs font-black uppercase tracking-[0.25em] text-amber-400">Order Court</p>
      <h1 className="page-title mt-1 font-black text-white">The watch order is on trial.</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-400">
        Evidence comes from the same debate data behind each guide — spoiler-safe, no plot points named.
        Your verdict is stamped on this device only. There is no global tally and we will not invent one.
      </p>
      <div className="mt-8"><CourtClient trials={allTrials()} /></div>
      <nav aria-label="More" className="mt-10 flex flex-wrap gap-2">
        {[["/passport", "🛂 Anime Passport"], ["/panic", "🚨 Sequel Panic Room"], ["/play", "Play"]].map(([href, label]) => (
          <Link key={href} href={href} className="inline-flex min-h-[44px] items-center rounded-full border border-white/15 px-4 text-sm font-bold text-zinc-200 hover:border-amber-400/60">{label}</Link>
        ))}
      </nav>
    </main>
  );
}
