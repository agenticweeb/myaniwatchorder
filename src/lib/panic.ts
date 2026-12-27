/** Sequel Panic Room math. Renewal + franchise-matched news only; dates
 *  only when premiereDateFromNews finds one stated in coverage, else TBA.
 *  Tiers reuse computeCatchUpDeadline (src/lib/catchup.ts). */
import { computeCatchUpDeadline, daysUntil } from "./catchup.ts";
import { premiereDateFromNews, type NewsItem } from "./news.ts";
export interface PanicTier { id: "casual" | "grind" | "no-sleep"; label: string; epsPerDay: number; daysNeeded: number | null; note: string }
export type PanicLevel = "calm" | "watchful" | "panic" | "meltdown" | "unrated-no-date" | "unrated-no-total";
export const PANIC_LEVELS: PanicLevel[] = ["calm", "watchful", "panic", "meltdown", "unrated-no-date", "unrated-no-total"];
/** Accepts the legacy "unknown-date" share param, maps to unrated-no-date. */
export function parsePanicLevel(raw: string | null): PanicLevel | null {
  if (raw === "unknown-date") return "unrated-no-date";
  return PANIC_LEVELS.includes(raw as PanicLevel) ? (raw as PanicLevel) : null;
}
/** Display label, or null to suppress: with a date but no episode total
 *  the level is unrated for a data reason levelText already explains;
 *  printing "Panic level: unrated-no-total" reads as a rating. */
export function panicLevelLabel(level: PanicLevel): string | null {
  if (level === "unrated-no-total") return null;
  if (level === "unrated-no-date") return "unrated — premiere date TBA";
  return level;
}
export interface PanicEntry {
  slug: string; title: string; headline: string; source: string; url: string;
  publishedAt: string; premiereDate: string | null; premiereLabel: string | null;
  daysLeft: number | null; totalEpisodes: number | null; fillerEpisodes: number;
  hours: number | null; tiers: PanicTier[]; level: PanicLevel; levelText: string;
}
export function panicTiers(epsToWatch: number): PanicTier[] {
  const mk = (id: PanicTier["id"], label: string, epsPerDay: number, note: string): PanicTier => ({
    id, label, epsPerDay,
    daysNeeded: epsToWatch > 0 ? Math.ceil(epsToWatch / epsPerDay) : 0, note,
  });
  return [
    mk("casual", "Casual", 2, "Two episodes with dinner. Civilized."),
    mk("grind", "Grind", 6, "Six a day. Group chat goes on mute."),
    mk("no-sleep", "No Sleep", 14, "Fourteen a day. Tell your job it is a family emergency (it is)."),
  ];
}
export function panicLevel(hoursPerDay: number | null, hasDate: boolean): { level: PanicLevel; text: string } {
  if (!hasDate) return { level: "unrated-no-date", text: "Premiere date TBA in coverage. Panic level unrated until a date is stated." };
  if (hoursPerDay === null) return { level: "unrated-no-total", text: "Episode total unknown in our data. Panic level unrated, not invented." };
  if (hoursPerDay <= 1) return { level: "calm", text: "Calm. Casual pace finishes with room to spare." };
  if (hoursPerDay <= 3) return { level: "watchful", text: "Watchful. Grind pace required, no heroics." };
  if (hoursPerDay <= 6) return { level: "panic", text: "Panic. No-sleep tier or skip filler harder." };
  return { level: "meltdown", text: "Meltdown. Essential arcs only; dodge spoilers after." };
}
/** franchiseTotals: slug -> {totalEpisodes, fillerEpisodes} from existing
 *  curated/filler data, assembled server-side. Missing total = honest null. */
export function buildPanicEntries(
  items: NewsItem[],
  franchiseName: (slug: string) => string | null,
  totals: Record<string, { totalEpisodes: number; fillerEpisodes: number }>,
  now = new Date(),
): PanicEntry[] {
  const renewals = items.filter((i) => i.category === "renewal" && i.franchiseSlug);
  const bySlug = new Map<string, NewsItem>();
  for (const item of renewals) {
    const prev = bySlug.get(item.franchiseSlug!);
    if (!prev || item.publishedAt > prev.publishedAt) bySlug.set(item.franchiseSlug!, item);
  }
  return [...bySlug.values()].map((item) => {
    const slug = item.franchiseSlug!;
    const premiere = premiereDateFromNews(items, slug);
    const daysLeft = premiere ? daysUntil(premiere.date, now) : null;
    const total = totals[slug];
    const catchup = total
      ? computeCatchUpDeadline({ totalEpisodes: total.totalEpisodes, fillerEpisodes: total.fillerEpisodes, skipFiller: true, daysLeft })
      : null;
    const { level, text } = panicLevel(catchup?.hoursPerDay ?? null, Boolean(premiere));
    return {
      slug, title: franchiseName(slug) ?? slug, headline: item.title,
      source: item.source, url: item.url, publishedAt: item.publishedAt,
      premiereDate: premiere?.date ?? null, premiereLabel: premiere?.label ?? null,
      daysLeft, totalEpisodes: total?.totalEpisodes ?? null,
      fillerEpisodes: total?.fillerEpisodes ?? 0,
      hours: catchup?.hours ?? null,
      tiers: catchup ? panicTiers(catchup.epsToWatch) : [],
      level, levelText: text,
    };
  }).sort((a, b) => (a.daysLeft ?? Infinity) - (b.daysLeft ?? Infinity));
}
export function panicCardPath(slug: string, level: PanicLevel): string {
  return `/api/chart-card?view=panic&slug=${encodeURIComponent(slug)}&level=${level}`;
}
/** Share URL encodes slug+level; /panic generateMetadata rebuilds the
 *  same panic card as its OG image. */
export function panicSharePath(slug: string, level: PanicLevel): string {
  return `/panic?slug=${encodeURIComponent(slug)}&level=${level}`;
}
