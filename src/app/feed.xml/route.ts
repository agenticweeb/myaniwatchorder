import { getNews, CATEGORY_LABELS, fanTake } from "@/lib/news";
import { buildRss, type FeedEntry } from "@/lib/rss";
import { getYearChart, entriesForView, listChartYears } from "@/lib/charts/year-chart";
import { primaryChartYear } from "@/lib/dynamic-date";
import { buildFillerShameTable } from "@/lib/charts/filler-shame";
export const runtime = "nodejs";
export const revalidate = 3600;
/** RSS: hourly news wire + chart updates. Dates come from source data
 *  (publishedAt / snapshotDate); entries without a real date omit pubDate. */
export async function GET() {
  const base = process.env.NEXT_PUBLIC_SITE_URL || "https://aniwatchorder.cc";
  const { items } = getNews();
  const newsEntries: FeedEntry[] = items.slice(0, 40).map((item) => ({
    title: item.title,
    // Items link the source article; our franchise page rides in the
    // description so the feed never traps readers on our own hub.
    link: item.url,
    guid: `news:${item.id}`,
    description: `${fanTake(item) ?? ""} Source: ${item.source}. ${item.summary ?? ""}${item.franchiseSlug ? ` Catch-up guide: ${base}/news/${item.franchiseSlug}` : ""}`.trim(),
    pubDate: item.publishedAt,
    category: CATEGORY_LABELS[item.category] ?? "News",
  }));
  const chartEntries: FeedEntry[] = [];
  try {
    const year = primaryChartYear();
    const chart = await getYearChart(year);
    const top = entriesForView(chart, "top-rated").slice(0, 3);
    if (top.length > 0) {
      chartEntries.push({
        title: `Best Anime of ${year}: ${top.map((e) => `#${e.rank} ${e.title}`).join(", ")}`,
        link: `${base}/charts/${year}`,
        guid: `chart:${year}:${chart.snapshotDate ?? "live"}`,
        description: `Top rated chart for ${year} from AniList snapshot data${chart.snapshotDate ? ` dated ${chart.snapshotDate}` : ""}.`,
        pubDate: chart.snapshotDate ? `${chart.snapshotDate}T00:00:00Z` : null,
        category: "Charts",
      });
    }
    const years = await listChartYears();
    const shame = buildFillerShameTable();
    const arcMapDate = [...shame.ranked, ...shame.zeroFillerUnverified]
      .map((r) => r.updatedAt).filter(Boolean).sort().at(-1);
    chartEntries.push({
      title: "Filler Hall of Shame + time-cost charts",
      link: `${base}/charts/filler-hall-of-shame`,
      guid: `charts:hub:${years.at(-1) ?? year}`,
      description: "Franchises ranked by skippable filler percentage and shortest-path hours, computed from our curated arc maps.",
      // pubDate only from a real arc-map updatedAt; omitted when unknown.
      pubDate: arcMapDate ? `${arcMapDate}T00:00:00Z` : null, category: "Charts",
    });
  } catch { /* news-only feed beats a 500 */ }
  const xml = buildRss({
    title: "MyAniWatchOrder — Anime News + Charts",
    link: base,
    description: "Hourly anime news matched to watch-order guides, plus chart updates. Watch orders and filler lists only, no video streams.",
    entries: [...newsEntries, ...chartEntries],
  });
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, max-age=3600, s-maxage=3600" } });
}
