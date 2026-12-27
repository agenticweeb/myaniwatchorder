import type { Metadata } from "next";
import Link from "next/link";
import { PassportClient } from "@/components/PassportClient";
import { buildFillerShameTable } from "@/lib/charts/filler-shame";
import { clampCardInt, clampCardHours } from "@/lib/passport";
export const revalidate = 3600;
const title = "Anime Passport — Your Watch-Order Stamps";
const description = "Stamps from your own tracked progress and watchlist: hours traveled, filler you could refuse, rare stamps, and an exportable share card. Local data, no fake rank.";
/** Share URLs encode stamps/completed/hours/rare; OG image rebuilds the
 *  identical card from those params (clamped server-side again). */
export async function generateMetadata({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }): Promise<Metadata> {
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? sp[k] : null);
  const stamps = clampCardInt(one("stamps"), 500);
  const completed = clampCardInt(one("completed"), 500);
  const hours = clampCardHours(one("hours"));
  const rare = clampCardInt(one("rare"), 6);
  const shared = stamps > 0 || hours > 0;
  const og = shared
    ? `/api/chart-card?view=passport&stamps=${stamps}&completed=${completed}&hours=${hours}&rare=${rare}`
    : "/api/chart-card?view=passport";
  const shareTitle = shared ? `Anime Passport: ${stamps} stamps, ${hours}h traveled` : title;
  return { title: shareTitle, description, alternates: { canonical: "/passport" },
    openGraph: { title: shareTitle, description, images: [{ url: og, width: 1600, height: 900, alt: "Anime Passport share card" }] },
    twitter: { card: "summary_large_image", title: shareTitle, description, images: [og] } };
}
export default function PassportPage() {
  const fillerRows = buildFillerShameTable().ranked.map((r) => ({
    franchiseName: r.franchiseName, fillerEps: r.fillerEps, fillerPct: r.fillerPct,
    hoursSaved: r.hoursSaved, verified: r.verified,
  }));
  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6">
      <p className="text-xs font-black uppercase tracking-[0.25em] text-amber-400">Anime Passport</p>
      <h1 className="page-title mt-1 font-black text-white">Every franchise leaves a stamp.</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-400">
        Built from progress and watchlist saved on this device (the same store the guides write to).
        Hours assume 24 minutes per episode and say so. Filler-refused hours come from our{" "}
        <Link href="/charts/filler-hall-of-shame" className="font-bold text-amber-300">Filler Hall of Shame</Link> arc maps.
      </p>
      <div className="mt-8"><PassportClient fillerRows={fillerRows} /></div>
      <nav aria-label="More" className="mt-10 flex flex-wrap gap-2">
        {[["/court", "⚖️ Order Court"], ["/panic", "🚨 Sequel Panic Room"], ["/watchlist", "Your watchlist"], ["/play", "Play"]].map(([href, label]) => (
          <Link key={href} href={href} className="inline-flex min-h-[44px] items-center rounded-full border border-white/15 px-4 text-sm font-bold text-zinc-200 hover:border-amber-400/60">{label}</Link>
        ))}
      </nav>
    </main>
  );
}
