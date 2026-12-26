import { readFileSync } from "node:fs";
import path from "node:path";

export type NewsCategory = "announcement" | "trailer" | "renewal" | "delay" | "record" | "other";
export interface NewsItem {
  id: string; title: string; summary: string; url: string;
  source: string; publishedAt: string; category: NewsCategory;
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
