import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getNews, CATEGORY_LABELS, CATEGORY_STYLES, fanTake, relativeTime } from "@/lib/news";
import { franchisesWithNews, newsForFranchise } from "@/lib/franchise-news";
import { getFranchiseBySlug } from "@/lib/seo/franchises";
export const revalidate = 3600;
/** Only franchises with matched items exist; everything else is a real 404
 *  (dynamicParams stays on so hourly news can add a franchise without a
 *  rebuild, but the notFound gate is data-driven). */
export function generateStaticParams() {
  return franchisesWithNews(getNews().items)
    .filter((f) => getFranchiseBySlug(f.slug))
    .map((f) => ({ franchise: f.slug }));
}
export async function generateMetadata({ params }: { params: Promise<{ franchise: string }> }): Promise<Metadata> {
  const { franchise: slug } = await params;
  const franchise = getFranchiseBySlug(slug);
  const items = newsForFranchise(getNews().items, slug);
  if (!franchise || items.length === 0) return {};
  const title = `${franchise.name} News — Latest Announcements`;
  const description = `Latest ${franchise.name} news matched to our watch-order guide: ${items.length} stor${items.length === 1 ? "y" : "ies"}, newest ${items[0].publishedAt.slice(0, 10)}. Source-credited headlines, updated hourly.`;
  return { title, description, alternates: { canonical: `/news/${slug}` },
    openGraph: { title, description, images: [{ url: `/api/chart-card?view=guide&slug=${slug}`, width: 1600, height: 900, alt: `${franchise.name} watch order card` }] },
    twitter: { card: "summary_large_image", title, description, images: [`/api/chart-card?view=guide&slug=${slug}`] } };
}
export default async function FranchiseNewsPage({ params }: { params: Promise<{ franchise: string }> }) {
  const { franchise: slug } = await params;
  const franchise = getFranchiseBySlug(slug);
  const items = newsForFranchise(getNews().items, slug);
  if (!franchise || items.length === 0) notFound();
  const others = franchisesWithNews(getNews().items).filter((f) => f.slug !== slug && getFranchiseBySlug(f.slug));
  const itemListSchema = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `${franchise.name} news`,
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem", position: i + 1, name: item.title, url: item.url,
    })),
  };
  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListSchema) }} />
      <p className="text-xs font-black uppercase tracking-[0.25em] text-amber-400">Franchise news</p>
      <h1 className="mt-1 text-4xl font-black text-white">{franchise.name} news</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-400">
        {items.length} matched stor{items.length === 1 ? "y" : "ies"} from the hourly wire. Headlines link to the
        source; the catch-up route is ours.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link href={`/watch-order/${slug}`} className="inline-flex min-h-[44px] items-center rounded-full bg-amber-400 px-4 text-sm font-black text-black">Catch up: {franchise.name} watch order →</Link>
        <Link href="/panic" className="inline-flex min-h-[44px] items-center rounded-full border border-white/15 px-4 text-sm font-bold text-zinc-200">🚨 Panic Room</Link>
        <Link href="/news" className="inline-flex min-h-[44px] items-center rounded-full border border-white/15 px-4 text-sm font-bold text-zinc-200">All anime news</Link>
      </div>
      <div className="mt-8 space-y-4">
        {items.map((item) => (
          <article key={item.id} className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] sm:flex">
            {item.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={item.image} alt="" loading="lazy" className="aspect-[16/9] w-full object-cover sm:aspect-auto sm:w-64" />
            ) : null}
            <div className="p-5">
              <span className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-black uppercase tracking-wide ${CATEGORY_STYLES[item.category]}`}>{CATEGORY_LABELS[item.category]}</span>
              <span className="ml-2 text-xs font-bold text-zinc-400">{item.source} · {relativeTime(item.publishedAt)} · {item.publishedAt.slice(0, 10)}</span>
              <a href={item.url} target="_blank" rel="noopener noreferrer" className="mt-2 block text-lg font-black leading-snug text-white hover:text-amber-200">{item.title}</a>
              {item.summary && <p className="mt-1 text-sm leading-6 text-zinc-400">{item.summary}</p>}
              <p className="mt-2 text-sm font-semibold text-amber-200">{fanTake(item)}</p>
            </div>
          </article>
        ))}
      </div>
      {others.length > 0 && (
        <nav aria-label="Other franchise news" className="mt-10">
          <h2 className="font-black text-white">More franchise news</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {others.map((f) => (
              <Link key={f.slug} href={`/news/${f.slug}`} className="inline-flex min-h-[44px] items-center rounded-full border border-white/15 px-4 text-sm font-bold text-zinc-200 hover:border-amber-400/60">
                {getFranchiseBySlug(f.slug)?.name} ({f.count})
              </Link>
            ))}
          </div>
        </nav>
      )}
    </main>
  );
}
