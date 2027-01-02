#!/usr/bin/env node
/** Fetch anime news RSS -> data/news.json. $0, no deps, fail-soft per feed.
 *  Headline + short summary + source link + credit only. Never full articles.
 *  Usage: node scripts/fetch-news.mjs [--dry-run] */
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const FEEDS = [
  { source: "Anime News Network", url: "https://www.animenewsnetwork.com/news/rss.xml", priority: 1 },
  { source: "Crunchyroll News", url: "https://cr-news-api-service.prd.crunchyrollsvc.com/v1/en-US/rss", priority: 2 },
  { source: "MyAnimeList", url: "https://myanimelist.net/rss/news.xml", priority: 3 },
  { source: "Anime Corner", url: "https://animecorner.me/feed/", priority: 4 },
];

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", "#39": "'", "#8217": "’", "#8211": "–", "#8212": "—", "#8230": "…" };
export function decodeEntities(s) {
  return s.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (m, e) => {
    if (ENTITIES[e]) return ENTITIES[e];
    if (e.startsWith("#x")) return String.fromCodePoint(parseInt(e.slice(2), 16));
    if (e.startsWith("#")) return String.fromCodePoint(parseInt(e.slice(1), 10));
    return m;
  });
}
export function stripHtml(s) {
  const once = decodeEntities(String(s || "").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/<[^>]+>/g, " "));
  return decodeEntities(once.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
}
function tag(block, name) {
  const m = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i"));
  return m ? stripHtml(m[1]) : "";
}
export function categorize(title, summary = "") {
  // Mirror of classifyNews in src/lib/news.ts. Bare "Season 2" != renewal:
  // finale previews, manga-chapter guides, streaming notices stay "other".
  const t = `${title} ${summary}`.toLowerCase();
  if (/\b(delay|delayed|postpon|hiatus|pushed back)\b/.test(t)) return "delay";
  if (/\b(what chapter|where to start the manga|manga chapter|finale (scene|preview)|wraps up|concludes serialization)\b/.test(t)) return "other";
  const seasonRef = "(?:season \\d+|\\d+(?:st|nd|rd|th) season|second season|third season|fourth season|fifth season|new season|final season|sequel|part \\d+)";
  if (/\b(trailer|teaser|promo video|promotional video|pv\b|key visual|preview video|special video)\b/.test(t)
      && !new RegExp(`\\b${seasonRef}\\b[^.]*\\bannounced\\b`).test(t)) return "trailer";
  if (new RegExp(`\\b${seasonRef}\\b[^.]*\\b(announced|announces|confirmed|greenlit|ordered|coming|revealed)\\b`).test(t)
      || new RegExp(`\\b(gets|receives|announces|reveals)\\b[^.]*\\b${seasonRef}\\b`).test(t)
      || /\b(renewed|renewal|returns for (a )?(new|another)|sequel (announced|confirmed|greenlit))\b/.test(t)) return "renewal";
  if (/\b(record|best-selling|highest|million copies|box office|breaks)\b/.test(t)) return "record";
  if (/\b(licens\w*|collab\w*|illustration)\b/.test(t) && !/\b(adaptation|greenlit)\b/.test(t)) return "other";
  if (/\b(announc\w*|adaptation|greenlit|premiere|debut|casts|joins cast|gets anime|anime adaptation)\b/.test(t)) return "announcement";
  return "other";
}
export function extractImage(block) {
  const patterns = [
    /<media:thumbnail[^>]*\burl=["']([^"']+)["']/i,
    /<media:content[^>]*\burl=["']([^"']+)["']/i,
    /<media:thumbnail[^>]*>\s*(https?:\/\/[^<\s]+)\s*<\/media:thumbnail>/i,
    /<enclosure[^>]*\burl=["']([^"']+)["'][^>]*type=["']image\//i,
    /<enclosure[^>]*type=["']image\/[^"']*["'][^>]*\burl=["']([^"']+)["']/i,
    /&lt;img[^&]*?src=(?:&quot;|")([^"&]+)(?:&quot;|")/i,
    /<img[^>]*\bsrc=["']([^"']+)["']/i,
  ];
  for (const re of patterns) {
    const m = block.match(re);
    if (m) { const u = decodeEntities(m[1]).trim(); if (/^https:\/\//.test(u)) return u; }
  }
  return null;
}
/** Franchise slug/name pairs parsed from the site's own SEO list, stays in sync. */
export function loadFranchises(root = process.cwd()) {
  try {
    const src = readFileSync(path.join(root, "src/lib/seo/franchises.ts"), "utf8");
    return [...src.matchAll(/slug:\s*"([^"]+)",\s*\n\s*name:\s*"([^"]+)"/g)]
      .map((m) => ({ slug: m[1], name: m[2] }));
  } catch { return []; }
}
const norm = (t) => t.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
// Bare common-word aliases false-match ordinary headlines ("a fate worse
// than death", Cyberpunk 2077 game news). They only count with franchise
// punctuation/capitalization in the raw title; full names always count.
const COMMON_WORD_ALIASES = new Set(["fate", "cyberpunk"]);
export function matchFranchise(title, franchises) {
  const hay = ` ${norm(title)} `;
  let best = null;
  for (const f of franchises) {
    const aliases = new Set([f.name, f.name.split(/[:/]/)[0], f.name.replace(/\bSeries\b/i, ""), f.slug.replace(/-/g, " ")]);
    for (const a of aliases) {
      const n = norm(a);
      if (n.length < 4 || !hay.includes(` ${n} `)) continue;
      if (COMMON_WORD_ALIASES.has(n)) {
        const cap = n[0].toUpperCase() + n.slice(1);
        if (!new RegExp(`\\b${cap}\\s*[/:]|\\b${cap} [A-Z]`).test(title)) continue;
      }
      if (!best || n.length > best.len) best = { slug: f.slug, len: n.length };
    }
  }
  return best?.slug ?? null;
}
export function parseRss(xml, source, franchises = []) {
  const items = [];
  for (const m of String(xml).matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi)) {
    const b = m[1];
    const title = tag(b, "title");
    const url = tag(b, "link");
    if (!title || !/^https?:\/\//.test(url)) continue;
    const summaryRaw = tag(b, "description");
    const summary = summaryRaw.length > 200 ? `${summaryRaw.slice(0, 197).trimEnd()}...` : summaryRaw;
    const dateRaw = tag(b, "pubDate") || tag(b, "dc:date");
    const d = new Date(dateRaw);
    items.push({
      id: createHash("sha256").update(url).digest("hex").slice(0, 16),
      title, summary, url, source,
      publishedAt: Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString(),
      category: categorize(title, summary),
      image: extractImage(b),
      franchiseSlug: matchFranchise(title, franchises),
    });
  }
  return items;
}
export function normalizeTitle(t) {
  return t.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\b(the|a|an|anime|new|season)\b/g, " ").replace(/\s+/g, " ").trim();
}
export function titleSimilarity(a, b) {
  const A = new Set(normalizeTitle(a).split(" ").filter(Boolean));
  const B = new Set(normalizeTitle(b).split(" ").filter(Boolean));
  if (!A.size || !B.size) return 0;
  let hit = 0; for (const w of A) if (B.has(w)) hit++;
  return hit / Math.min(A.size, B.size);
}
/** Dedupe cross-source: feeds passed in priority order, earlier source wins. */
export function dedupeNews(feedItems) {
  const kept = [];
  for (const item of feedItems) {
    const dup = kept.find((k) => k.url === item.url || titleSimilarity(k.title, item.title) >= 0.75);
    if (dup) { // ANN wins the headline, duplicate may carry the image —
      // but only from a same-category duplicate (mirror of clusterNews
      // in src/lib/news.ts), else image/slug describe a different story.
      if (item.category === dup.category && !dup.image && item.image) dup.image = item.image;
      if (item.category === dup.category && !dup.franchiseSlug && item.franchiseSlug) dup.franchiseSlug = item.franchiseSlug;
      continue;
    }
    kept.push(item);
  }
  return kept.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).slice(0, 60);
}

async function main() {
  const dry = process.argv.includes("--dry-run");
  const all = [];
  const franchises = loadFranchises();
  for (const feed of FEEDS) {
    try {
      const res = await fetch(feed.url, { headers: { "User-Agent": "Mozilla/5.0 (compatible; MyAniWatchOrder/1.0)" }, signal: AbortSignal.timeout(20000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const items = parseRss(await res.text(), feed.source, franchises);
      console.log(`${feed.source}: ${items.length} items`);
      all.push(...items);
    } catch (e) {
      console.error(`${feed.source}: FAILED ${e.message} (continuing)`);
    }
  }
  const items = dedupeNews(all);
  console.log(`Total ${all.length} -> deduped ${items.length}`);
  if (!items.length) { console.error("Zero items from all feeds; refusing to overwrite news.json"); process.exit(1); }
  if (dry) { console.log(JSON.stringify(items.slice(0, 3), null, 1)); return; }
  const out = path.join(process.cwd(), "data", "news.json");
  mkdirSync(path.dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify({ generatedAt: new Date().toISOString(), items }, null, 1));
  console.log(`Wrote ${out}`);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) main();
