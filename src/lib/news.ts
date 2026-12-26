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
