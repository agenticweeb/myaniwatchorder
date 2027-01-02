import { readFileSync } from "node:fs";
import path from "node:path";

export type NewsCategory = "announcement" | "trailer" | "renewal" | "delay" | "record" | "other";
export interface NewsItem {
  id: string; title: string; summary: string; url: string;
  source: string; publishedAt: string; category: NewsCategory;
  image?: string | null; franchiseSlug?: string | null;
  clusterCount?: number; clusterSources?: string[];
}
export interface NewsFeed { generatedAt: string | null; items: NewsItem[] }

export const CATEGORY_LABELS: Record<NewsCategory, string> = {
  announcement: "Announcement", trailer: "Trailer", renewal: "New Season",
  delay: "Delay", record: "Record", other: "News",
};


/** Category rules mirrored in scripts/fetch-news.mjs categorize(). A bare
 *  "Season 2" mention is NOT a renewal — finale previews, manga-chapter
 *  guides and streaming notices stay "other". Renewal needs an announce verb. */
export function classifyNews(title: string, summary = ""): NewsCategory {
  const t = `${title} ${summary}`.toLowerCase();
  if (/\b(delay|delayed|postpon|hiatus|pushed back)\b/.test(t)) return "delay";
  if (/\b(what chapter|where to start the manga|manga chapter|finale (scene|preview)|wraps up|concludes serialization)\b/.test(t)) return "other";
  if (/\b(trailer|teaser|promo video|promotional video|pv\b|key visual|preview video|special video)\b/.test(t)
      && !/\b(season \d+|\d+(?:st|nd|rd|th) season|second season|third season|fourth season|new season|final season)\b[^.]*\bannounced\b/.test(t)) return "trailer";
  const seasonRef = "(?:season \\d+|\\d+(?:st|nd|rd|th) season|second season|third season|fourth season|fifth season|new season|final season|sequel|part \\d+)";
  if (new RegExp(`\\b${seasonRef}\\b[^.]*\\b(announced|announces|confirmed|greenlit|ordered|coming|revealed)\\b`).test(t)
      || new RegExp(`\\b(gets|receives|announces|reveals)\\b[^.]*\\b${seasonRef}\\b`).test(t)
      || /\b(renewed|renewal|returns for (a )?(new|another)|sequel (announced|confirmed|greenlit))\b/.test(t)) return "renewal";
  if (/\b(record|best-selling|highest|million copies|box office|breaks)\b/.test(t)) return "record";
  if (/\b(licens\w*|collab\w*|illustration)\b/.test(t) && !/\b(adaptation|greenlit)\b/.test(t)) return "other";
  if (/\b(announc\w*|adaptation|greenlit|premiere|debut|casts|joins cast|gets anime|anime adaptation)\b/.test(t)) return "announcement";
  return "other";
}

/** Server-only. data/news.json is committed hourly by GitHub Actions ($0).
 *  Missing/corrupt file renders honest empty state, never throws. */
export function getNews(): NewsFeed {
  try {
    const raw = readFileSync(path.join(process.cwd(), "data", "news.json"), "utf8");
    const data = JSON.parse(raw) as NewsFeed;
    const items = (data.items ?? [])
      .filter((i) => i && typeof i.title === "string" && /^https?:\/\//.test(i.url ?? ""))
      // Reclassify at read time: stored categories go stale when rules improve.
      .map((i) => ({ ...i, category: classifyNews(i.title, i.summary ?? "") }));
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
  record: "border-zinc-300/50 bg-zinc-300/10 text-zinc-200",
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
/** Hero = most important non-sensitive story; obituaries never lead. */
export function pickHero(items: NewsItem[], now = new Date()): { hero: NewsItem | null; rest: NewsItem[] } {
  const sorted = rankedNews(items, now);
  const hero = sorted.find((i) => !isSensitiveNews(i)) ?? sorted[0] ?? null;
  return { hero, rest: sorted.filter((i) => i !== hero) };
}
function hashId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul(h, 16777619); }
  return Math.abs(h);
}
function franchiseLabel(item: NewsItem): string {
  if (item.franchiseSlug) return item.franchiseSlug.split("-").map(w=>w? w[0].toUpperCase()+w.slice(1):w).join(" ");
  // Never split on a bare "-": it decapitates hyphenated titles
  // ("Laid-Back Camp" -> "Laid"). Colon or spaced dash only.
  const parts = item.title.split(/:|\s[-–—]\s/);
  const m = parts[0].trim();
  return parts.length > 1 && m.length >= 3 && m.length <= 42 ? m : "This one";
}
// Personal / industry / non-anime stories never earn a canned take, even
// when a category keyword happens to match ("Announces Marriage/Game").
const NO_TAKE_RE = /\b(marriage|married|game|data breach|ends service|roundup|review|in memoriam|manga (ends|ended)|ends serialization|illustration|collab\w*|licens\w*|theme song|opening song|ending song|key visual|teaser visual|new visual|updated visual|to stream on|streams? on)\b/i;
/** Strong title-only evidence the category template's claim is true.
 *  Summary keywords and bare "announces" / "key visual" do not count. */
function categoryEvidenced(item: NewsItem): boolean {
  const t = item.title.toLowerCase();
  const seasonRef = "(?:season \\d+|\\d+(?:st|nd|rd|th) season|second season|third season|fourth season|fifth season|new season|final season|sequel|part \\d+)";
  switch (item.category) {
    case "renewal": return new RegExp(`\\b${seasonRef}\\b`).test(t)
      && /\b(announced|announces|confirmed|greenlit|ordered|revealed|gets|receives|returns)\b/.test(t);
    case "trailer": return /\b(trailer|teaser|promo video|promotional video|pv)\b/.test(t);
    case "announcement": return /\b(anime adaptation|gets (an? )?anime|greenlit|new anime|anime (announced|revealed|confirmed))\b/.test(t);
    case "delay": return /\b(delay|delayed|postpon\w*|hiatus|pushed back)\b/.test(t);
    case "record": return /\b(record|best-selling|million copies|box office)\b/.test(t);
    default: return false; // "other" never earns a canned take
  }
}
const GENERIC_LABELS = new Set(["UPDATE", "ROUNDUP", "NEWS", "WATCH", "VIDEO", "TRAILER", "EXCLUSIVE", "BREAKING", "REVIEW", "ANNOUNCEMENT"]);
/** No caption beats a bad caption: null unless the claim is evidenced in
 *  the title AND the subject appears verbatim in the title. Sensitive
 *  stories keep the one safe line. Render sites render nothing on null. */
export function fanTake(item: NewsItem): string | null {
  if (isSensitiveNews(item)) return "Respect where it is due.";
  if (NO_TAKE_RE.test(item.title) || !categoryEvidenced(item)) return null;
  const who = franchiseLabel(item);
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  if (who === "This one" || GENERIC_LABELS.has(who.toUpperCase())
      || /^['"‘’“”]|['"‘’“”]$/.test(who)
      || (!item.franchiseSlug && who.split(" ").length > 5)
      || !` ${norm(item.title)} `.includes(` ${norm(who)} `)) return null;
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
/** Homepage headlines: anime release / trailer / season news only.
 *  Title-evidenced — marriage, games, live-action, visuals/theme songs,
 *  roundups, records and delays never qualify, whatever the category. */
export function isHomepageHeadline(item: NewsItem): boolean {
  const t = item.title.toLowerCase();
  if (isSensitiveNews(item)) return false;
  if (/\b(marriage|married|game|live-action|roundup|review|data breach|ends service|box office|million copies|delay\w*|postpon\w*|hiatus|illustration|collab\w*|licens\w*|manga (ends|ended)|ends serialization)\b/.test(t)) return false;
  const seasonRef = "(?:season \\d+|\\d+(?:st|nd|rd|th) season|second season|third season|fourth season|fifth season|new season|final season|sequel|part \\d+)";
  const trailer = /\b(trailer|teaser|promo video|promotional video|pv)\b/.test(t);
  const season = new RegExp(`\\b${seasonRef}\\b`).test(t)
    && /\b(announced|announces|confirmed|greenlit|ordered|revealed|gets|receives|returns|premiere\w*|debut\w*|airs|airing)\b/.test(t);
  const release = /\b(premieres|debuts|airs in|airing in|release date|opens in|gets (an? )?anime|anime adaptation|new anime (announced|revealed|confirmed))\b/.test(t);
  return trailer || season || release;
}

/** Homepage strip: eligible headlines only, hero rule first, no same-franchise neighbours. */
export function pickHomepageNews(items: NewsItem[], limit = 3): NewsItem[] {
  const { hero, rest } = pickHero(items.filter(isHomepageHeadline));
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

// ── Importance ranking ──────────────────────────────────────────────
// Fans care about announcements/new seasons/trailers first; wire filler
// last. Score = category weight + franchise match + image + source
// priority + recency decay. Sensitive stories sink, never lead.
const CATEGORY_WEIGHT: Record<NewsCategory, number> = {
  announcement: 50, renewal: 48, trailer: 40, record: 38, delay: 30, other: 10,
};
const SOURCE_WEIGHT: Record<string, number> = {
  "Anime News Network": 10, "Crunchyroll News": 8, "Anime Corner": 6, "MyAnimeList": 4,
};
const LOW_SIGNAL_RE = /\b(illustration|collab\w*|licens\w*|music video|opening song|ending song|theme song|visual celebrates|festive visuals?|roundup|rankings?\s*[–—-]|vote for|stage highlights|to stream on|streams? on (hulu|netflix|disney|crunchyroll)|streaming (on|from))\b/i;
export function importanceScore(item: NewsItem, now = new Date()): number {
  const ageHours = Math.max(0, (now.getTime() - new Date(item.publishedAt).getTime()) / 3600000);
  const recency = 20 * Math.exp(-ageHours / 72);
  // Franchise boost only where fans act on it: a new season / announcement
  // for a guide we own. A Conan teaser or Demon Slayer illustration earns none.
  const franchiseBoost = item.franchiseSlug && (item.category === "renewal" || item.category === "announcement") ? 18 : 0;
  const lowSignal = LOW_SIGNAL_RE.test(`${item.title} ${item.summary}`) ? 35 : 0;
  return (CATEGORY_WEIGHT[item.category] ?? 10)
    + franchiseBoost
    + (item.image ? 8 : 0)
    + (SOURCE_WEIGHT[item.source] ?? 0)
    + recency
    - lowSignal
    - (isSensitiveNews(item) ? 80 : 0);
}
/** Cluster same-story reports: same franchise (or none) + similar title.
 *  Representative = highest importance; clusterCount/sources ride along so
 *  the grid shows one card per story, not five Black Clover cards. */
function titleTokens(title: string): Set<string> {
  // Generic season/part/number tokens never prove same story: every
  // renewal headline contains "season 2".
  const stop = new Set(["the","a","an","anime","new","gets","reveals","announces","announced","shares","unveils","for","with","from","and","its","in","on","to","of","season","final","part","cour","movie","film"]);
  return new Set(title.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/)
    .filter((w) => w.length > 1 && !/^\d+$/.test(w) && !stop.has(w)));
}
export function titleSimilarity(a: string, b: string): number {
  const A = titleTokens(a), B = titleTokens(b);
  if (!A.size || !B.size) return 0;
  let hit = 0; for (const w of A) if (B.has(w)) hit++;
  return hit < 2 ? 0 : hit / Math.min(A.size, B.size);
}
export function clusterNews(items: NewsItem[]): NewsItem[] {
  const reps: NewsItem[] = [];
  for (const item of items) {
    const rep = reps.find((r) =>
      (r.franchiseSlug ?? null) === (item.franchiseSlug ?? null) || !r.franchiseSlug || !item.franchiseSlug
        ? titleSimilarity(r.title, item.title) >= 0.5
        : false);
    if (rep) {
      rep.clusterCount = (rep.clusterCount ?? 1) + 1;
      rep.clusterSources = [...new Set([...(rep.clusterSources ?? [rep.source]), item.source])];
      // Borrow image/slug only from same-category duplicates, so the
      // caption subject and image cannot describe a different story.
      if (item.category === rep.category && !rep.image && item.image) rep.image = item.image;
      if (item.category === rep.category && !rep.franchiseSlug && item.franchiseSlug) rep.franchiseSlug = item.franchiseSlug;
    } else reps.push({ ...item, clusterCount: 1, clusterSources: [item.source] });
  }
  return reps;
}
/** Importance-ranked, story-clustered feed for hero/grid/homepage. */
export function rankedNews(items: NewsItem[], now = new Date()): NewsItem[] {
  return clusterNews(sortNews(items, "importance", now));
}
export type NewsSort = "importance" | "date";
export function sortNews(items: NewsItem[], sort: NewsSort, now = new Date()): NewsItem[] {
  const byDate = (a: NewsItem, b: NewsItem) => b.publishedAt.localeCompare(a.publishedAt);
  return [...items].sort(sort === "date" ? byDate
    : (a, b) => importanceScore(b, now) - importanceScore(a, now) || byDate(a, b));
}
/** Only categories that actually have stories — empty lanes never render. */
export function availableCategories(items: NewsItem[]): { cat: NewsCategory; count: number }[] {
  const order: NewsCategory[] = ["announcement", "renewal", "trailer", "record", "delay", "other"];
  return order.map((cat) => ({ cat, count: items.filter((i) => i.category === cat).length }))
    .filter((x) => x.count > 0);
}
export const SOURCE_BADGES: Record<string, string> = {
  "Anime News Network": "ANN", "Crunchyroll News": "Crunchyroll",
  "Anime Corner": "Anime Corner", "MyAnimeList": "MAL",
};
