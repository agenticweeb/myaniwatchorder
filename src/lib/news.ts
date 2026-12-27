import { readFileSync } from "node:fs";
import path from "node:path";

export type NewsCategory = "announcement" | "trailer" | "renewal" | "delay" | "record" | "other";
export interface NewsItem {
  id: string; title: string; summary: string; url: string;
  source: string; publishedAt: string; category: NewsCategory;
  image?: string | null; franchiseSlug?: string | null;
}
export interface NewsFeed { generatedAt: string | null; items: NewsItem[] }

export const CATEGORY_LABELS: Record<NewsCategory, string> = {
  announcement: "Announcement", trailer: "Trailer", renewal: "New Season",
  delay: "Delay", record: "Record", other: "News",
};

/** Server-only. data/news.json is committed hourly by GitHub Actions ($0).
 *  Missing/corrupt file renders honest empty state, never throws. */
export function getNews(): NewsFeed {
  try {
    const raw = readFileSync(path.join(process.cwd(), "data", "news.json"), "utf8");
    const data = JSON.parse(raw) as NewsFeed;
    const items = (data.items ?? []).filter(
      (i) => i && typeof i.title === "string" && /^https?:\/\//.test(i.url ?? "")
    );
    return { generatedAt: data.generatedAt ?? null, items };
  } catch {
    return { generatedAt: null, items: [] };
  }
}

export function groupByDay(items: NewsItem[]): { day: string; items: NewsItem[] }[] {
  const groups = new Map<string, NewsItem[]>();
  for (const item of items) {
    const day = item.publishedAt.slice(0, 10);
    if (!groups.has(day)) groups.set(day, []);
    groups.get(day)!.push(item);
  }
  return [...groups.entries()].sort((a, b) => b[0].localeCompare(a[0]))
    .map(([day, dayItems]) => ({ day, items: dayItems }));
}

export const CATEGORY_STYLES: Record<NewsCategory, string> = {
  announcement: "border-red-400/50 bg-red-400/10 text-red-300",
  trailer: "border-violet-400/50 bg-violet-400/10 text-violet-300",
  renewal: "border-emerald-400/50 bg-emerald-400/10 text-emerald-300",
  delay: "border-sky-400/50 bg-sky-400/10 text-sky-300",
  record: "border-amber-400/60 bg-amber-400/15 text-amber-300",
  other: "border-zinc-400/40 bg-zinc-400/10 text-zinc-300",
};
export function dayLabel(day: string, now = new Date()): string {
  const today = now.toISOString().slice(0, 10);
  const y = new Date(now.getTime() - 86400000).toISOString().slice(0, 10);
  if (day === today) return "Today";
  if (day === y) return "Yesterday";
  return new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });
}
export function relativeTime(iso: string, now = new Date()): string {
  const mins = Math.max(0, Math.floor((now.getTime() - new Date(iso).getTime()) / 60000));
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

const SENSITIVE_RE = /\b(dies|died|death|passes away|passed away|obituary|funeral|hospitali[sz]ed|arrested|suicide)\b/i;
export function isSensitiveNews(item: NewsItem): boolean {
  return SENSITIVE_RE.test(`${item.title} ${item.summary}`);
}
/** Hero = first non-sensitive story; obituaries never lead the page. */
export function pickHero(items: NewsItem[]): { hero: NewsItem | null; rest: NewsItem[] } {
  const idx = items.findIndex((i) => !isSensitiveNews(i));
  if (idx === -1) return { hero: items[0] ?? null, rest: items.slice(1) };
  return { hero: items[idx], rest: items.filter((_, i) => i !== idx) };
}
function hashId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul(h, 16777619); }
  return Math.abs(h);
}
function franchiseLabel(item: NewsItem): string {
  if (item.franchiseSlug) return item.franchiseSlug.split("-").map(w=>w? w[0].toUpperCase()+w.slice(1):w).join(" ");
  const parts = item.title.split(/[:\-–—]/);
  const m = parts[0].trim();
  return parts.length > 1 && m.length >= 3 && m.length <= 42 ? m : "This one";
}
export function fanTake(item: NewsItem): string {
  if (isSensitiveNews(item)) return "Respect where it is due.";
  const who = franchiseLabel(item);
  const variants: Record<NewsCategory,string[]> = {
    renewal: [
      `${who} is back. Catch up now or dodge spoilers for months.`,
      `New ${who} locked in — your watchlist just got a deadline. Catch up before premiere week.`,
      `${who} fans eating again. Catch up now, thank yourself later.`,
    ],
    trailer: [
      `${who} trailer dropped — watch it, then check what you need to finish first.`,
      `That ${who} trailer is doing numbers for a reason. Queue the homework.`,
      `${who} showed its hand. Hype now, catch-up math next.`,
    ],
    delay: [
      `${who} delayed. Painful, but a rushed season is worse. Rewatch window opens.`,
      `More waiting on ${who}. Use it to finish the backlog properly.`,
      `${who} slips — annoying, not fatal. Better late than a slideshow.`,
    ],
    record: [
      `${who} numbers do not lie. This one earned its crowd.`,
      `The ${who} crowd showed up in force. Bandwagon or masterpiece?`,
      `${who} just posted a stat worth arguing about.`,
    ],
    announcement: [
      `${who} announced. Day-one watchlist material or wait-and-see?`,
      `New ${who} on the board — queue it now or let the first reviews bleed?`,
      `${who} news just changed somebody's whole season plan.`,
    ],
    other: [
      `${who}: worth knowing before your next episode.`,
      `Small ${who} update, real consequences for your queue.`,
      `${who} check-in — file this before the group chat does.`,
    ],
  };
  const list = variants[item.category] ?? variants.other;
  return list[hashId(item.id || item.title) % list.length];
}
/** Homepage strip: hero rule first, never sensitive lead, no same-franchise neighbours. */
export function pickHomepageNews(items: NewsItem[], limit = 3): NewsItem[] {
  const { hero, rest } = pickHero(items);
  const picked: NewsItem[] = hero ? [hero] : [];
  for (const item of rest) {
    if (picked.length >= limit) break;
    const prev = picked[picked.length-1];
    if (item.franchiseSlug && prev?.franchiseSlug === item.franchiseSlug) continue;
    if (picked.some(x=>x.id===item.id)) continue;
    picked.push(item);
  }
  // If dedupe starved the strip, fill from rest (still non-adjacent where possible).
  if (picked.length < limit) for (const item of rest) {
    if (picked.length >= limit) break;
    if (!picked.some(x=>x.id===item.id)) picked.push(item);
  }
  return picked;
}
const MONTHS: Record<string,number> = {january:0,february:1,march:2,april:3,may:4,june:5,july:6,august:7,september:8,october:9,november:10,december:11};
/** Explicit premiere/opening date stated in a matched news item. Never publishedAt. */
export function premiereDateFromNews(items: NewsItem[], franchiseSlug: string): {date:string;label:string}|null {
  for (const item of items) {
    if (item.franchiseSlug !== franchiseSlug) continue;
    if (!["renewal","trailer","announcement"].includes(item.category)) continue;
    const text = `${item.title} ${item.summary}`;
    const m = /\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?\b/i.exec(text);
    if (!m) continue;
    const published = new Date(item.publishedAt);
    let year = m[3] ? Number(m[3]) : published.getUTCFullYear();
    let d = new Date(Date.UTC(year, MONTHS[m[1].toLowerCase()], Number(m[2])));
    if (!m[3] && d.getTime() < published.getTime()) { year++; d = new Date(Date.UTC(year, MONTHS[m[1].toLowerCase()], Number(m[2]))); }
    return { date: d.toISOString().slice(0,10), label: `Date stated in ${item.source} coverage` };
  }
  return null;
}
