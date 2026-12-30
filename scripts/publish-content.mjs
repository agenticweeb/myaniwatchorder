#!/usr/bin/env node
/** Creative content rotation publisher — NOT news-only.
 *  3 slots/day (06/12/18 UTC) cycle 16 fan formats, never adjacent-repeat:
 *  news, best/worst rated, niche genre, hidden gem, favourited, trending,
 *  character duel, studio wars, filler shame, debate, daily game, archive
 *  era, airing, start-cold, time-cost. Every post: hook + real numbers +
 *  fan take + debate question + image (chart card or cover).
 *  Idempotency: data/published-content.json {posted:{[type:date:id]:{...}}}.
 *  Usage: node scripts/publish-content.mjs [--dry-run] [--slot=0|1|2]
 *         [--date=YYYY-MM-DD] [--simulate=7] [--channels=bluesky,discord,telegram,xpack]
 *  Env (send only): BLUESKY_HANDLE, BLUESKY_APP_PASSWORD,
 *  DISCORD_POST_WEBHOOK, RELAY_URL, RELAY_SECRET. */
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { formatBluesky, formatDiscord, formatTelegram, formatXPack, importanceScore, isLowSignalNews, pickUnposted, publishItem, shortenWords } from "./publish-news.mjs";
import { FILLER_FACTS, isoWeek } from "./debate-pack.mjs";

const SITE = "https://aniwatchorder.cc";
// Weekly calendar (Mon..Sun x 3 slots). News = 2/21 slots, under 1/3 cap,
// and only posts if importance clears NEWS_THRESHOLD (else trending fills).
export const CALENDAR = [
  ["top10", "character-duel", "news"],        // Mon
  ["niche-genre", "roulette", "hidden-gem"],  // Tue
  ["episode-war", "studio-wars", "countdown"],// Wed
  ["tier-list", "worst-rated", "news"],       // Thu
  ["court", "oshi", "forecast"],             // Fri
  ["nostalgia", "time-cost", "daily-game"],   // Sat
  ["panic", "filler-shame", "hot-take"],      // Sun
];
export const TYPES = [...new Set(CALENDAR.flat())];
export const NEWS_THRESHOLD = 65;
export const GENRES = ["Action", "Romance", "Sports", "Mecha", "Psychological", "Slice of Life", "Horror", "Comedy"];
const card = (qs) => `${SITE}/api/chart-card?${qs}`;
/** Image + true aspect for Bluesky embed (portrait covers forced 16:9
 *  render a blank band — Batch 4 sin, never again). */
const cardImg = (qs) => ({ image: card(qs), imageAspect: { width: 16, height: 9 } });
const coverImg = (i) => ({ image: i?.coverImage?.large ?? null, imageAspect: { width: 3, height: 4 } });
const titleOf = (i) => (i?.title?.english || i?.title?.romaji || "Untitled").replace(/\s+/g, " ").trim();
/** Word-boundary shorten; strip long dash subtitles first so the
 *  recognisable name survives ("Re:ZERO Season 4", not "Re:ZERO -Start…"). */
const CLEAN_NAMES = [
  [/^Mushoku Tensei: Jobless Reincarnation( Season \d+)?/i, "Mushoku Tensei$1"],
  [/^Frieren: Beyond Journey['’]s End( Season \d+)?/i, "Frieren$1"],
  [/^BLEACH: Thousand-Year Blood War.*/i, "BLEACH TYBW"],
  [/^Demon Slayer: Kimetsu no Yaiba/i, "Demon Slayer"],
  [/^That Time I Got Reincarnated as a Slime/i, "Tensura (Slime Isekai)"],
  [/^Re:ZERO -Starting Life in Another World-/i, "Re:ZERO"],
  [/^JUJUTSU KAISEN/i, "Jujutsu Kaisen"],
  [/^SPY x FAMILY/i, "Spy x Family"],
  [/^The Villainess Is Adored by the Prince of the Neighbor Kingdom/i, "The Adored Villainess"],
  [/^STEEL BALL RUN JoJo's Bizarre Adventure/i, "Steel Ball Run (JoJo)"],
  [/^Cosmic Princess Kaguya!/i, "Cosmic Princess Kaguya"],
  [/^Even the Student Council Has Its Holes!/i, "Student Council Holes"],
  [/^The Ramparts of Ice/i, "The Ramparts of Ice"],
  [/^Journal with Witch/i, "Journal with Witch"],
];
export function shortTitle(t, max = 52) {
  let clean = String(t ?? "Untitled").replace(/\s+/g, " ").replace(/\s*-{2,}\s*/g, " — ").trim();
  for (const [re, rep] of CLEAN_NAMES) clean = clean.replace(re, rep);
  if (clean.length > 40 && clean.includes(": ")) {
    const [head, ...rest] = clean.split(": ");
    const season = rest.join(": ").match(/Season \d+/)?.[0];
    if (head.length >= 4) clean = season && !head.includes(season) ? `${head} ${season}` : head;
  }
  if (clean.length > 28) clean = clean.replace(/\s*-[^-]{18,}-\s*/g, " ").replace(/\s+/g, " ").trim();
  return shortenWords(clean, max);
}
const short = shortTitle;
const slugify = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const num = (n) => Number(n ?? 0).toLocaleString("en-US");

export function dayOfYear(date) {
  return Math.floor((Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
    - Date.UTC(date.getUTCFullYear(), 0, 0)) / 86400000);
}
/** Slot index -> format. Sequential cycle: adjacent slots/days never repeat. */
export function rotationFor(date, slot) {
  const dow = (date.getUTCDay() + 6) % 7; // Mon=0
  const seq = (dayOfYear(date) - 1) * 3 + slot;
  return { type: CALENDAR[dow][slot], seq, cycle: Math.floor(seq / 21) + (dayOfYear(date) % 7) };
}
export function slotForHour(hour) { return hour < 9 ? 0 : hour < 15 ? 1 : 2; }

const scored = (items, floor = 5000) => items.filter((i) => i.averageScore != null && (i.popularity ?? 0) >= floor);
export function pickWorst(items, offset = 0) {
  const pool = scored(items).sort((a, b) => a.averageScore - b.averageScore || b.popularity - a.popularity);
  return pool.length ? pool[offset % Math.min(pool.length, 5)] : null;
}
export function pickNiche(items, genre, offset = 0) {
  const pool = scored(items, 1000).filter((i) => (i.genres ?? []).includes(genre))
    .sort((a, b) => b.averageScore - a.averageScore || b.popularity - a.popularity);
  return pool.length ? pool[offset % Math.min(pool.length, 5)] : null;
}
const rotatePick = (pool, cycle) => (pool.length ? pool[((cycle % pool.length) + pool.length) % pool.length] : null);
/** 14-day entity+image cooldown: same franchise/card never headlines
 *  twice inside two weeks across formats (Shippuden x3 was slop). */
const asSet = (v) => new Set(v ?? []);
export const entityKeyForItem = (i) => slugify(shortTitle(titleOf(i)).replace(/\s+(Season|Part|Cour)\s+\d+.*$/i, ""));
function pickAvoid(ctx, pool, cycle, keyFn, imageFn = null) {
  if (!pool.length) return null;
  const recentE = asSet(ctx.recentEntities); const recentI = asSet(ctx.recentImages);
  const start = ((cycle % pool.length) + pool.length) % pool.length;
  for (let k = 0; k < pool.length; k++) {
    const cand = pool[(start + k) % pool.length];
    if (recentE.has(keyFn(cand))) continue;
    if (imageFn && recentI.has(imageFn(cand))) continue;
    return cand;
  }
  // Pool exhausted (only 7 mapped filler franchises): least-recently
  // used entity wins, never the same franchise back-to-back weeks.
  const lastSeen = (cand) => Math.max(...[keyFn(cand)].map((k) => [...recentE].lastIndexOf(k)), -1);
  return [...pool].sort((x, y) => lastSeen(x) - lastSeen(y))[0];
}
/** Visual versus: covers/portraits both sides + top titles, not text
 *  boxes. Card route validates ca/cb host = s4.anilist.co only. */
const versusCard = (label, a, am, b, bm, extra = {}) => cardImg(
  `view=versus&label=${encodeURIComponent(label)}&a=${encodeURIComponent(a)}&am=${encodeURIComponent(am)}&b=${encodeURIComponent(b)}&bm=${encodeURIComponent(bm)}`
  + (extra.ca ? `&ca=${encodeURIComponent(extra.ca)}` : "") + (extra.cb ? `&cb=${encodeURIComponent(extra.cb)}` : "")
  + (extra.ta ? `&ta=${encodeURIComponent(extra.ta)}` : "") + (extra.tb ? `&tb=${encodeURIComponent(extra.tb)}` : ""));
/** Franchise cover from snapshot/archive items (tier/roulette tiles). */
function franchiseCover(ctx, franchise) {
  const base = franchise.toLowerCase().replace(/:.*$/, "").trim();
  const pool = [...(ctx.items ?? []), ...Object.values(ctx.archive ?? {}).flat()];
  const hit = pool.find((i) => titleOf(i).toLowerCase().startsWith(base) && i.coverImage?.large)
    ?? pool.find((i) => titleOf(i).toLowerCase().includes(base) && i.coverImage?.large);
  return hit?.coverImage?.large ?? null;
}
const coverParam = (ctx, franchise) => { const c = franchiseCover(ctx, franchise); return c ? `&ca=${encodeURIComponent(c)}` : ""; };

/** Arc-level filler blocks parsed from src/data/arc-maps/*.ts (the same
 *  maps the Hall of Shame computes from). Roulette/tier posts name a
 *  real arc with its real episode count — never a franchise total
 *  dressed as an arc. Same-name blocks merge; eps<2 singles dropped. */
export function loadArcFacts(root = process.cwd()) {
  const dir = path.join(root, "src", "data", "arc-maps");
  const byKey = new Map();
  for (const file of existsSync(dir) ? readdirSync(dir) : []) {
    if (!file.endsWith(".ts") || file === "index.ts") continue;
    const src = readFileSync(path.join(dir, file), "utf8");
    const franchise = src.match(/franchiseName:\s*"([^"]+)"/)?.[1];
    if (!franchise) continue;
    const cap = Number(src.match(/fillerVerifiedThrough:\s*(\d+)/)?.[1] ?? Infinity);
    const arcRe = /name:\s*"([^"]+)"(?:(?!\bname:|\bimportance:)[\s\S])*?importance:\s*"(skippable|recommended)",(?:\s*\/\/[^\n]*\n)*\s*ranges:\s*\[([\s\S]*?)\]/g;
    for (const m of src.matchAll(arcRe)) {
      let eps = 0;
      for (const r of m[3].matchAll(/startEpisode:\s*(\d+),\s*endEpisode:\s*(\d+|Infinity)/g)) {
        const end = r[2] === "Infinity" ? cap : Math.min(Number(r[2]), cap);
        if (Number.isFinite(end) && end >= Number(r[1])) eps += end - Number(r[1]) + 1;
      }
      const arcName = m[1].replace(/\s*\((?:filler|Filler)[^)]*\)\s*$/i, "").trim();
      const key = `${franchise}:${arcName}:${m[2]}`;
      const prev = byKey.get(key);
      if (prev) prev.eps += eps;
      else byKey.set(key, { franchiseName: franchise, arcName, eps, importance: m[2], verified: cap !== Infinity });
    }
  }
  return [...byKey.values()].filter((a) => a.eps >= 2)
    .map((a) => ({ ...a, hours: Math.floor((a.eps * 24 / 60) * 10) / 10 }))
    .sort((a, b) => b.eps - a.eps);
}
/** Fallback when arc maps are absent (unit tests): two hand-checked arcs. */
export const FALLBACK_ARCS = [
  { franchiseName: "Bleach", arcName: "Bount Arc — Earth & Soul Society Assault", eps: 45, hours: 18, importance: "skippable", verified: false },
  { franchiseName: "One Piece", arcName: "G-8 Arc", eps: 11, hours: 4.4, importance: "recommended", verified: true },
];

/** Build one post item for a format. ctx = loaded data (injectable for tests). */
function buildPostInner(type, ctx, date = new Date(), cycle = 0) {
  const fallback = (name) => { const p = buildPostInner(name, ctx, date, cycle); return p ? { ...p, type: name, calendarType: type } : null; };
  const { items = [], year = date.getUTCFullYear(), characters = [], studios = [],
    news = [], publishedNews = { posted: {} }, archive = {}, arcs = FALLBACK_ARCS,
    snapshotDate = null } = ctx;
  // Honest year labelling: Jan posts on a Dec snapshot say so.
  const snapLabel = snapshotDate ? `${year} snapshot, ${snapshotDate}` : `${year} snapshot`;
  const skippableArcs = arcs.filter((a) => a.importance === "skippable");
  const recommendedArcs = arcs.filter((a) => a.importance === "recommended");
  const top = scored(items).sort((a, b) => b.averageScore - a.averageScore || b.popularity - a.popularity);
  const base = { type, source: "AniList", category: "other", attribution: false };
  switch (type) {
    case "news": {
      // Casting/visual/streaming filler never takes the news slot, even
      // when its raw importance clears the bar.
      const eligible = news.filter((n) => !isLowSignalNews(n));
      const item = pickUnposted(eligible, publishedNews, date);
      if (!item || importanceScore(item, date) < NEWS_THRESHOLD) return fallback("hidden-gem");
      return { ...item, type, attribution: true, id: `news:${item.id}`, imageAspect: { width: 16, height: 9 } };
    }
    case "best-rated": {
      const i = pickAvoid(ctx, top.slice(0, 10), cycle, entityKeyForItem); if (!i) return null;
      const rank = top.indexOf(i) + 1;
      return { ...base, id: `best:${i.id}`, entities: [entityKeyForItem(i)], hook: rank === 1 ? `👑 BEST ANIME OF ${year} (${snapLabel})` : `👑 TOP 10 ANIME OF ${year} (${snapLabel})`,
        title: `#${rank} ${short(titleOf(i))} — ${i.averageScore}% on AniList`,
        summary: `${num(i.popularity)} fans tracking it, ${num(i.favourites)} call it a favourite. The crown is not safe, but today it sits here.`,
        url: `${SITE}/charts/${year}`, ...cardImg(`year=${year}&view=top-rated`),
        question: "Deserved #1 energy or is the real king robbed? 👇" };
    }
    case "worst-rated": {
      const worstPool = scored(items).sort((a, b) => a.averageScore - b.averageScore || b.popularity - a.popularity).slice(0, 8);
      const i = pickAvoid(ctx, worstPool, cycle, entityKeyForItem); if (!i) return null;
      return { ...base, id: `worst:${i.id}`, entities: [entityKeyForItem(i)], hook: `🗑️ WORST RATED ANIME OF ${year} (${snapLabel})`,
        title: `${short(titleOf(i))} — ${i.averageScore}% on AniList`,
        summary: `${num(i.popularity)} people still showed up for this. Floor is real: only shows 5,000+ fans tracked count, no obscure punching down.`,
        url: `${SITE}/charts/${year}`, ...coverImg(i),
        question: "Secretly fun trash or genuinely unwatchable? Defend it. 👇" };
    }
    case "niche-genre": {
      const genre = GENRES[((cycle % GENRES.length) + GENRES.length) % GENRES.length];
      const nichePool = scored(items, 1000).filter((x) => (x.genres ?? []).includes(genre))
        .sort((a, b) => b.averageScore - a.averageScore || b.popularity - a.popularity);
      const i = pickAvoid(ctx, nichePool.slice(0, 5), cycle, entityKeyForItem); if (!i) return null;
      const runner = nichePool.find((x) => x.id !== i.id);
      const margin = runner ? i.averageScore - runner.averageScore : null;
      return { ...base, id: `niche:${genre}:${i.id}`, entities: [entityKeyForItem(i)], hook: `🎯 BEST ${genre.toUpperCase()} ANIME OF ${year} (${snapLabel})`,
        title: `${short(titleOf(i))} — ${i.averageScore}% on AniList`,
        summary: `${num(i.popularity)} tracking, ${num(i.favourites)} favourites.${runner ? ` Runner-up ${short(titleOf(runner), 36)} sits at ${runner.averageScore}% — margin ${margin} point${margin === 1 ? "" : "s"}, ${margin >= 3 ? "a real gap" : "basically a coin flip"}.` : ""}`,
        url: `${SITE}/discover`, ...coverImg(i),
        question: `Best ${genre} of ${year} or are we missing the real one? 👇` };
    }
    case "hidden-gem": {
      const pool = scored(items, 1000).filter((i) => i.averageScore >= 82 && i.popularity < 40000)
        .sort((a, b) => b.averageScore - a.averageScore);
      const i = pickAvoid(ctx, pool.slice(0, 12), cycle, entityKeyForItem); if (!i) return null;
      return { ...base, id: `gem:${i.id}`, entities: [entityKeyForItem(i)], hook: "💎 HIDDEN GEM ALERT",
        title: `${short(titleOf(i))} — ${i.averageScore}% and barely anyone is watching`,
        summary: `Only ${num(i.popularity)} tracking a ${i.averageScore}% show. Loved by few, ignored by the crowd. Fix that.`,
        url: `${SITE}/charts/${year}`, ...coverImg(i),
        question: "How is this not bigger? Gatekeeping or bad marketing? 👇" };
    }
    case "most-favourited": {
      const pool = [...items].sort((a, b) => (b.favourites ?? 0) - (a.favourites ?? 0));
      const i = pickAvoid(ctx, pool.slice(0, 10), cycle, entityKeyForItem); if (!i) return null;
      return { ...base, id: `fav:${i.id}`, entities: [entityKeyForItem(i)], hook: "❤️ MOST FAVOURITED ANIME",
        title: `${short(titleOf(i))} — ${num(i.favourites)} fans call it their favourite`,
        summary: `Scores fade, favourites are forever. ${i.averageScore ? `${i.averageScore}% average, ` : ""}${num(i.popularity)} tracking.`,
        url: `${SITE}/charts/${year}`, ...coverImg(i),
        question: "All-time favourite material or recency bias? 👇" };
    }
    case "trending": {
      const pool = items.filter((x) => (x.popularity ?? 0) >= 50000 && x.averageScore != null)
        .sort((a, b) => (b.trending ?? 0) - (a.trending ?? 0));
      const i = pickAvoid(ctx, pool.slice(0, 10), cycle, entityKeyForItem); if (!i) return null;
      return { ...base, id: `trend:${i.id}`, entities: [entityKeyForItem(i)], hook: "📈 EVERYONE IS WATCHING THIS",
        title: `${short(titleOf(i))} is trending hard right now`,
        summary: `Trend score ${num(i.trending)}, ${num(i.popularity)} tracking${i.averageScore ? `, ${i.averageScore}% on AniList` : ""}. The timeline has decided.`,
        url: `${SITE}/charts/${year}`, ...cardImg(`year=${year}&view=trending`),
        question: "Joining the wave or waiting for the hype to die? 👇" };
    }
    case "character-duel": {
      if (characters.length < 2) return null;
      const a = pickAvoid(ctx, characters.slice(0, 40), cycle * 2, (c) => slugify(c.name));
      // Rivalry narrative: nearest favourites rival = photo-finish race,
      // not arbitrary cross-franchise pairing.
      const rivals = characters.slice(0, 40).filter((c) => c.id !== a?.id && !asSet(ctx.recentEntities).has(slugify(c.name)))
        .sort((x, y) => Math.abs(x.favourites - a.favourites) - Math.abs(y.favourites - a.favourites));
      const b = rivals[0] ?? pickAvoid(ctx, characters.slice(0, 40).filter((c) => c.id !== a?.id), cycle * 2 + 7, (c) => slugify(c.name));
      if (!a || !b || a.id === b.id) return null;
      return { ...base, id: `duel:${a.id}:${b.id}`, entities: [slugify(a.name), slugify(b.name)], hook: "⚔️ CHARACTER DUEL",
        title: `${a.name} (${num(a.favourites)} favourites) vs ${b.name} (${num(b.favourites)})`,
        summary: `${short(a.mediaTitle, 36)} vs ${short(b.mediaTitle, 36)} — separated by only ${num(Math.abs(a.favourites - b.favourites))} favourites on AniList. One fandom push flips this ranking. Your heart breaks the tie.`,
        url: `${SITE}/charts/characters`, ...versusCard("Character Duel", a.name, `${num(a.favourites)} favs`, b.name, `${num(b.favourites)} favs`, { ca: a.image, cb: b.image, ta: short(a.mediaTitle, 40), tb: short(b.mediaTitle, 40) }),
        question: "Who wins the oshi war? Pick a side, no fence-sitting. 👇" };
    }
    case "studio-wars": {
      if (studios.length < 2) return null;
      const a = pickAvoid(ctx, studios.slice(0, 20), cycle, (x) => slugify(x.name));
      const b = pickAvoid(ctx, studios.slice(0, 20).filter((x) => x.id !== a?.id), cycle + 5, (x) => slugify(x.name));
      if (!a || !b || a.id === b.id) return null;
      return { ...base, id: `studio:${a.id}:${b.id}`, entities: [slugify(a.name), slugify(b.name)], hook: "🏭 STUDIO WARS",
        title: `${a.name} vs ${b.name}`,
        summary: `${a.name}: ${num(a.favourites)} favourites, avg ${a.avgScore}% across top titles (${short(a.topTitle, 36)}). ${b.name}: ${num(b.favourites)}, avg ${b.avgScore}% (${short(b.topTitle, 36)}).`,
        url: `${SITE}/charts/studios`, ...versusCard("Studio Wars", a.name, `${num(a.favourites)} favs - avg ${a.avgScore}%`, b.name, `${num(b.favourites)} favs - avg ${b.avgScore}%`, { ca: a.topCover, cb: b.topCover, ta: `Top: ${short(a.topTitle, 40)}`, tb: `Top: ${short(b.topTitle, 40)}` }),
        question: "Whose name on a poster makes you instantly seated? 👇" };
    }
    case "filler-shame": {
      const f = pickAvoid(ctx, FILLER_FACTS, cycle, (x) => slugify(x.name), (x) => card(`view=filler-shame&slug=${slugify(x.name)}`));
      return { ...base, source: f.verified ? "AnimeFillerList-verified via aniwatchorder.cc" : "Fan-mapped via aniwatchorder.cc",
        id: `filler:${f.name}`, hook: "🗑️ FILLER HALL OF SHAME",
        title: `${f.name} is ${f.pct}% filler — ${f.filler} of ${num(f.total)} episodes`,
        summary: `Skip it and save ${f.hours} hours of your life.${f.verified ? " Source-verified count." : " Fan-mapped count, labelled honest."} G-8 stays. Bount goes.`,
        url: `${SITE}/charts/filler-hall-of-shame`, ...cardImg(`view=filler-shame&slug=${slugify(f.name)}`),
        question: "Skip every filler arc or is one of them secretly peak? 👇" };
    }
    case "debate": {
      const debates = [
        ["Zero first or UBW first?", "Fate fans have fought this war for a decade. Chronology vs reveals, pick your poison."],
        ["Sub or dub for a first watch?", "No wrong answers, only friendships ending in the replies."],
        ["Is One Piece pacing actually fine?", "1,155 verified episodes deep and the debate still rages."],
        ["Seasonal hype or wait for the full season?", "Weekly suffering builds community. Binging builds peace."],
      ];
      const [q, take] = debates[isoWeek(date) % debates.length];
      return { ...base, source: "aniwatchorder.cc", id: `debate:${isoWeek(date)}:${q}`,
        hook: "🔥 DEBATE OF THE WEEK", title: q, summary: take,
        url: `${SITE}/court`, ...cardImg("view=play"), question: "Settle it. Best argument wins the replies. 👇" };
    }
    case "daily-game": {
      const f = pickAvoid(ctx, FILLER_FACTS, cycle + 3, (x) => slugify(x.name));
      return { ...base, source: "aniwatchorder.cc/play", id: `game:${date.toISOString().slice(0, 10)}`,
        hook: "🎮 DAILY FILLER GAME", title: `Guess: what % of ${f.name} is skippable filler?`,
        summary: `${num(f.total)} mapped episodes, 5 guesses, higher/lower hints. Answer lives in the game, not this post. No spoilers in replies.`,
        url: `${SITE}/play`, ...cardImg(`view=play&slug=${slugify(f.name)}`),
        question: "Drop your guess before you play. Closest wins bragging rights. 👇" };
    }
    case "archive-era": {
      const years = Object.keys(archive).map(Number).sort((a, b) => a - b);
      if (!years.length) return null;
      const y = years[((cycle % years.length) + years.length) % years.length];
      const pool = scored(archive[y] ?? [], 1000).sort((a, b) => b.averageScore - a.averageScore);
      const i = pool[0]; if (!i) return null;
      return { ...base, id: `era:${y}:${i.id}`, entities: [entityKeyForItem(i)], hook: `🕰️ BEST ANIME OF ${y}`,
        title: `${short(titleOf(i))} ruled ${y} — ${i.averageScore}% on AniList`,
        summary: `${num(i.popularity)} fans tracked it and it still tops its year. Aged like wine or nostalgia goggles?`,
        url: `${SITE}/charts/${y}`, ...cardImg(`year=${y}&view=top-rated`),
        question: `Was ${y} a peak year or are we romanticising it? 👇` };
    }
    case "airing":
    case "countdown": {
      // Countdown honesty: only RELEASING shows with a real nextAiring
      // timestamp and a popularity floor. No timestamp = no countdown
      // claim; swap to trending instead of lying by fallback.
      const nowSec = Math.floor(date.getTime() / 1000);
      const pool = items.filter((i) => i.status === "RELEASING" && (i.popularity ?? 0) >= 20000
        && i.nextAiringEpisode?.airingAt > nowSec)
        .sort((a, b) => a.nextAiringEpisode.airingAt - b.nextAiringEpisode.airingAt);
      const i = rotatePick(pool.slice(0, 5), cycle);
      if (!i) return fallback("most-favourited");
      const when = new Date(i.nextAiringEpisode.airingAt * 1000);
      const hoursLeft = Math.max(1, Math.round((i.nextAiringEpisode.airingAt - nowSec) / 3600));
      const ep = i.nextAiringEpisode.episode ? `episode ${i.nextAiringEpisode.episode}` : "next episode";
      return { ...base, id: `countdown:${i.id}:${i.nextAiringEpisode.airingAt}`, hook: "⏳ COUNTDOWN — NEW EPISODE INBOUND",
        title: `${short(titleOf(i))} ${ep} drops in about ${hoursLeft}h`,
        summary: `${when.toUTCString().slice(0, 22)} UTC. ${num(i.popularity)} tracking${i.averageScore ? `, ${i.averageScore}% so far` : ""}. Catch up now or eat spoilers.`,
        url: `${SITE}/discover`, ...coverImg(i),
        question: "Watching weekly or dodging spoilers until it ends? 👇" };
    }
    case "start-cold": {
      const pool = scored(items, 1000).filter((i) =>
        !(i.relations?.edges ?? []).some((e) => e.relationType === "PREQUEL"))
        .sort((a, b) => b.averageScore - a.averageScore);
      const i = pickAvoid(ctx, pool.slice(0, 12), cycle, entityKeyForItem); if (!i) return null;
      return { ...base, id: `cold:${i.id}`, entities: [entityKeyForItem(i)], hook: "🧊 START COLD TONIGHT",
        title: `${short(titleOf(i))} — episode 1 is the beginning, ${i.averageScore}%`,
        summary: `No prequel debt, no homework, no 40-entry timeline. ${num(i.popularity)} fans already in.`,
        url: `${SITE}/start-cold`, ...coverImg(i),
        question: "Tonight's pick or is your backlog already judging you? 👇" };
    }
    case "time-cost": {
      const pool = [...FILLER_FACTS].sort((a, b) => (a.total - a.filler) - (b.total - b.filler));
      const f = pickAvoid(ctx, pool, cycle, (x) => slugify(x.name));
      const eps = f.total - f.filler; const hours = Math.round(eps * 0.4 * 10) / 10;
      return { ...base, source: "aniwatchorder.cc/charts/time-cost", id: `time:${f.name}`,
        hook: "⏱️ WEEKEND BINGE MATH",
        title: `${f.name} filler-skipped: ${eps} episodes, about ${hours} hours`,
        summary: `That is the honest shortest path to caught-up. Weekend feasible or lifestyle choice? We did the math so you can lie to yourself accurately.`,
        url: `${SITE}/charts/time-cost`, ...cardImg(`view=time-cost&slug=${slugify(f.name)}`),
        question: "Could you clear it this weekend? Be honest. 👇" };
    }
    case "top10": {
      if (top.length < 3) return null;
      const [a, b, c, d, e] = top;
      // Movement arrows from snapshot diff; one snapshot = honest
      // collecting state, never invented arrows.
      const prev = ctx.prevItems ?? [];
      const prevRank = new Map(scored(prev).sort((x, y) => y.averageScore - x.averageScore || y.popularity - x.popularity).map((x, i) => [x.id, i + 1]));
      const arrow = (item, rank) => {
        if (!prev.length) return "";
        const was = prevRank.get(item.id);
        if (was == null) return " NEW";
        return was > rank ? ` ▲${was - rank}` : was < rank ? ` ▼${rank - was}` : " —";
      };
      const moveNote = prev.length
        ? `Movement vs ${ctx.prevDate ?? "previous snapshot"}: arrows in the list.`
        : `Movement arrows collecting: first snapshot ${snapshotDate ?? ""}, diff unlocks with the next daily snapshot. No fake arrows.`;
      return { ...base, id: `top10:${a.id}`, hook: `🏆 TOP 10 ANIME OF ${year} (${snapLabel})`,
        title: `1. ${short(titleOf(a), 30)} ${a.averageScore}%${arrow(a, 1)} · 2. ${short(titleOf(b), 30)} ${b.averageScore}%${arrow(b, 2)} · 3. ${short(titleOf(c), 30)} ${c.averageScore}%${arrow(c, 3)}`,
        summary: `4. ${short(titleOf(d), 34)} ${d.averageScore}%${arrow(d, 4)} · 5. ${short(titleOf(e), 34)} ${e.averageScore}%${arrow(e, 5)}. ${moveNote} ${num(a.popularity)} tracking the #1.`,
        url: `${SITE}/charts/${year}`, ...cardImg(`year=${year}&view=top-rated${a.coverImage?.large ? `&ca=${encodeURIComponent(a.coverImage.large)}` : ""}`),
        question: "Who got robbed out of the top 10? Name them. 👇" };
    }
    case "roulette": {
      const arc = pickAvoid(ctx, skippableArcs.filter((x) => x.eps >= 10).slice(0, 30), cycle + 1, (x) => slugify(x.franchiseName), (x) => card(`view=filler-shame&slug=${slugify(x.franchiseName)}`));
      if (!arc) return fallback("filler-shame");
      return { ...base, source: "aniwatchorder.cc/charts/filler-hall-of-shame",
        id: `roulette:${arc.franchiseName}:${arc.arcName}`,
        hook: "🎰 FILLER ROULETTE — SPIN YOUR SUFFERING",
        title: `Today's cursed arc: ${arc.franchiseName} — ${short(arc.arcName, 44)} (${arc.eps} eps)`,
        summary: `${arc.hours} hours of skippable filler in one mapped block.${arc.verified ? " Source-verified count." : " Fan-mapped count, labelled honest."} Endure it or skip it — your call, coward.`,
        url: `${SITE}/charts/filler-hall-of-shame`,
        ...cardImg(`view=roulette&franchise=${encodeURIComponent(arc.franchiseName)}&arc=${encodeURIComponent(short(arc.arcName, 44))}&eps=${arc.eps}&hours=${arc.hours}${coverParam(ctx, arc.franchiseName)}`),
        question: "Endure or skip? Screenshot your spin. 👇" };
    }
    case "episode-war": {
      // No per-episode rating data in snapshots — honest score-claim
      // format, never invented episode scores. Entities must clear a
      // recognisability floor (100k+ tracking, scored) so fans know the
      // names; obscure trending picks are slop. RELEASING preferred.
      const recognisable = scored(items, 100000);
      const releasing = recognisable.filter((i) => i.status === "RELEASING");
      const pool = (releasing.length >= 2 ? releasing : recognisable)
        .sort((a, b) => (b.trending ?? 0) - (a.trending ?? 0) || b.popularity - a.popularity)
        .slice(0, 8);
      if (pool.length < 2) return fallback("trending");
      const a = pickAvoid(ctx, pool, cycle, entityKeyForItem);
      const b = pickAvoid(ctx, pool.filter((x) => x.id !== a?.id), cycle + 3, entityKeyForItem);
      if (!a || !b || a.id === b.id) return fallback("trending");
      return { ...base, id: `epwar:${a.id}:${b.id}`, entities: [entityKeyForItem(a), entityKeyForItem(b)], hook: "⚔️ SEASON-SCORE DUEL",
        title: `${short(titleOf(a), 44)} vs ${short(titleOf(b), 44)}`,
        summary: `${a.averageScore}% with ${num(a.popularity)} tracking vs ${b.averageScore}% with ${num(b.popularity)} (${snapLabel}). Season averages, no invented episode ratings.`,
        url: `${SITE}/discover`,
        ...versusCard("Season-Score Duel", short(titleOf(a), 40), `${a.averageScore}% - ${num(a.popularity)} tracking`, short(titleOf(b), 40), `${b.averageScore}% - ${num(b.popularity)} tracking`, { ca: a.coverImage?.large, cb: b.coverImage?.large }),
        question: "Higher score or bigger crowd — whose season wins? 👇" };
    }
    case "tier-list": {
      const arc = pickAvoid(ctx, skippableArcs.filter((x) => x.eps >= 10).slice(0, 30), cycle + 2, (x) => slugify(x.franchiseName), (x) => card(`view=filler-shame&slug=${slugify(x.franchiseName)}`));
      if (!arc) return fallback("filler-shame");
      const sTier = recommendedArcs[0];
      return { ...base, source: "aniwatchorder.cc/charts/filler-hall-of-shame",
        id: `tier:${arc.franchiseName}:${arc.arcName}`,
        hook: "📊 ARC TIER LIST TIME",
        title: `${arc.franchiseName} — ${short(arc.arcName, 40)}: F tier, no debate?`,
        summary: `${arc.eps} skippable episodes, ${arc.hours} hours in one block.${sTier ? ` Meanwhile ${sTier.franchiseName} ${sTier.arcName} (${sTier.eps} eps) is filler fans actually defend — S tier.` : ""} Rank the rest.`,
        url: `${SITE}/charts/filler-hall-of-shame`,
        ...cardImg(`view=tier&franchise=${encodeURIComponent(arc.franchiseName)}&arc=${encodeURIComponent(short(arc.arcName, 44))}&eps=${arc.eps}&hours=${arc.hours}${sTier ? `&s=${encodeURIComponent(`${sTier.franchiseName} ${sTier.arcName}`)}&seps=${sTier.eps}` : ""}${coverParam(ctx, arc.franchiseName)}`),
        question: "Your S tier arc and F tier arc — go. 👇" };
    }
    case "court": {
      const trials = [
        ["Monogatari", "Light-novel order or broadcast order?", "monogatari-series", "broadcast-order", 15, 119],
        ["Gundam UC", "0079 TV or the movie trilogy first?", "gundam-uc", "tv-first", 12, 213],
        ["Steins;Gate", "Release order or the chronological 23β split?", "steins-gate", "release-order", 5, 50],
      ];
      const [name, q, slug, camp, entries, eps] = trials[cycle % trials.length];
      return { ...base, source: "aniwatchorder.cc/court", id: `court:${slug}:${cycle}`,
        hook: `⚖️ ORDER COURT: THE PEOPLE VS ${name.toUpperCase()}`, title: q,
        summary: `The route is ${entries} entries, ${eps} episodes, about ${Math.round(eps * 0.4)} hours either way — order is the only thing on trial. Evidence cards up, verdict stamp ready.`,
        url: `${SITE}/court`, ...cardImg(`view=court&slug=${slug}&camp=${camp}`),
        question: "Your verdict, judge. Case closed or appeal? 👇" };
    }
    case "oshi": {
      if (!characters.length) return null;
      const c = characters[cycle % Math.min(characters.length, 30)];
      return { ...base, id: `oshi:${c.id}`, entities: [slugify(c.name)], hook: "💖 YOUR OSHI VS THE WORLD",
        title: `${c.name} — ${num(c.favourites)} favourites on AniList`,
        summary: `${c.mediaTitle} fans have spoken. Mainstream and correct, or criminally underrated? Check where your oshi ranks.`,
        url: `${SITE}/charts/characters`, image: c.image ?? card("view=characters"),
        imageAspect: c.image ? { width: 3, height: 4 } : { width: 16, height: 9 },
        question: "Drop your oshi. We check the receipts. 👇" };
    }
    case "forecast": {
      // Honest forecast: no invented percentages. Pool offset differs
      // from episode-war so the same show does not headline twice a week.
      // Forecast only with real weekend relevance: RELEASING with an
      // episode landing inside 7 days. No airing data = no forecast;
      // swap to a strong distinct format instead of TBA filler.
      const nowSec = Math.floor(date.getTime() / 1000);
      const pool = scored(items, 50000).filter((x) => x.status === "RELEASING"
        && x.nextAiringEpisode?.airingAt > nowSec && x.nextAiringEpisode.airingAt <= nowSec + 7 * 86400)
        .sort((a, b) => a.nextAiringEpisode.airingAt - b.nextAiringEpisode.airingAt).slice(0, 10);
      const i = pickAvoid(ctx, pool, cycle + 5, entityKeyForItem); if (!i) return fallback("hidden-gem");
      const outlooks = [
        "Visibility: tears. Recommended gear: tissues and a free evening.",
        "Scattered cliffhangers expected. Secure snacks before landfall.",
        "High pressure system of hype. Backlog flooding in low-lying areas.",
        "Clear skies, heavy feels. Outdoor plans cancelled by choice.",
      ];
      return { ...base, id: `forecast:${i.id}:${date.toISOString().slice(0, 10)}`, entities: [entityKeyForItem(i)], hook: "🌦️ WEEKEND BINGE FORECAST",
        title: `Weekend outlook: heavy ${short(titleOf(i), 40)}`,
        summary: `${i.averageScore}% on AniList, ${num(i.popularity)} tracking. Episode ${i.nextAiringEpisode.episode ?? "next"} lands ${new Date(i.nextAiringEpisode.airingAt * 1000).toUTCString().slice(0, 16)} UTC — catch up before the weekend or eat spoilers. ${outlooks[((cycle % outlooks.length) + outlooks.length) % outlooks.length]}`,
        url: `${SITE}/discover`, ...coverImg(i),
        question: "What's your weekend forecast? 👇" };
    }
    case "nostalgia": return buildPostInner("archive-era", ctx, date, cycle);
    case "panic": {
      // Strict: a real renewal announcement for a franchise we map,
      // never a streaming/casting notice dressed as sequel panic.
      // Numbers come from the filler map; no map = no panic post.
      const item = news.filter((n) => n.category === "renewal" && n.franchiseSlug && !isLowSignalNews(n))
        .sort((a, b) => importanceScore(b, date) - importanceScore(a, date))[0];
      const fact = item ? FILLER_FACTS.find((f) => slugify(f.name) === item.franchiseSlug
        || item.franchiseSlug.startsWith(slugify(f.name))) : null;
      if (!item || !fact) return fallback("start-cold");
      const eps = fact.total - (fact.skippable ?? fact.filler);
      const hours = Math.round(eps * 0.4 * 10) / 10;
      return { ...base, source: "aniwatchorder.cc/panic", id: `panic:${item.franchiseSlug}:${item.id}`,
        hook: "🚨 SEQUEL PANIC ROOM",
        title: `${short(item.title, 64)} — can you catch up in time?`,
        summary: `Catch-up math: ${eps} essential episodes, about ${hours} hours filler-skipped (${fact.skippable ?? fact.filler} skippable of ${num(fact.total)} mapped). At 6 eps/day that is ${Math.ceil(eps / 6)} days. Premiere date TBA in coverage — panic level unrated, not invented.`,
        url: `${SITE}/panic`, ...cardImg(`view=panic&slug=${item.franchiseSlug}`),
        question: "Casual, grind, or no-sleep catch-up? 👇" };
    }
    case "hot-take": {
      const conan = FILLER_FACTS[0]; const op = FILLER_FACTS[FILLER_FACTS.length - 1];
      const favTop = [...items].sort((a, b) => (b.favourites ?? 0) - (a.favourites ?? 0))[0];
      const gemCount = scored(items, 1000).filter((x) => x.averageScore >= 82 && x.popularity < 40000).length;
      const takes = [
        ["Filler is not always trash. G-8 clears half of canon.", `One Piece maps ${op.filler} filler episodes through ${num(op.total)}; exactly one block, the 11-episode G-8 arc, earns a watch verdict. The other ${op.skippable} skippable eps save you ${op.hours} hours.`, "view=filler-shame&slug=one-piece"],
        ["A 90% score with no fans means nothing.", favTop ? `${short(titleOf(favTop), 40)} holds ${num(favTop.favourites)} favourites at ${favTop.averageScore}%. Favourites are forever, averages are weather.` : "Favourites are forever, averages are weather.", `year=${year}&view=most-favourited`],
        ["Watching weekly beats binging. Suffering is community.", `Conan fans waited through ${num(conan.total)} episodes, ${conan.pct}% of them filler. Weekly suffering built that fandom; the 7-day wait is the community.`, "view=filler-shame&slug=detective-conan"],
        ["Your backlog is not a personality.", `${gemCount} shows score 82%+ with under 40,000 tracking while the #1 pulls ${top[0] ? num(top[0].popularity) : "six figures"}. Quality is sitting unwatched — the backlog excuse is dead. Start one tonight.`, `year=${year}&view=hidden-gems`],
      ];
      const [t, take, img] = pickAvoid(ctx, takes, cycle, (x) => slugify(x[0].slice(0, 24)), (x) => card(x[2]));
      return { ...base, source: "aniwatchorder.cc", id: `take:${cycle}:${t.slice(0, 24)}`,
        hook: "🌶️ SUNDAY HOT TAKE", title: t, summary: take,
        url: SITE, ...cardImg(img),
        question: "Agree or ratio? Defend your side. 👇" };
    }
    default: return null;
  }
}

/** Public builder: attaches entity keys for the 14-day cooldown ledger. */
export function buildPost(type, ctx, date = new Date(), cycle = 0) {
  const post = buildPostInner(type, ctx, date, cycle);
  if (!post) return null;
  const entities = new Set(post.entities ?? []);
  const slugParam = post.image?.match(/[?&]slug=([^&]+)/)?.[1];
  if (slugParam) entities.add(decodeURIComponent(slugParam));
  for (const f of FILLER_FACTS) if (post.title.startsWith(f.name) || post.title.includes(`: ${f.name} `) || post.title.includes(`% of ${f.name}`)) entities.add(slugify(f.name));
  if (post.type === "news" && post.franchiseSlug) entities.add(post.franchiseSlug);
  // Title-derived franchise keys so item posts join the cooldown ledger.
  for (const part of String(post.title).split(/\s+vs\s+|\s+—\s+/)) {
    const key = slugify(part.replace(/^\d+\.\s*/, "").replace(/\s+(Season|Part|Cour)\s+\d+.*$/i, "").replace(/\s*\(.*$/, "").trim());
    if (key && key.length > 2 && !/^(top|best|worst|guess|weekend|today|the|broadcast|light|release|filler)/.test(key)) entities.add(key);
  }
  return { ...post, entities: [...entities] };
}

function readJson(p, fallback) { try { return JSON.parse(readFileSync(p, "utf8")); } catch { return fallback; } }
export function loadContext(root = process.cwd()) {
  const snapRoot = path.join(root, "data", "anilist-snapshots");
  let best = { items: [], year: new Date().getUTCFullYear() };
  for (const y of existsSync(snapRoot) ? readdirSync(snapRoot) : []) {
    const dir = path.join(snapRoot, y);
    const files = readdirSync(dir).filter((f) => f.endsWith(".json")).sort();
    if (!files.length) continue;
    const data = readJson(path.join(dir, files[files.length - 1]), { items: [] });
    const scoredCount = (data.items ?? []).filter((i) => i.averageScore != null).length;
    if (scoredCount > (best.scoredCount ?? -1)) {
      const prevData = files.length > 1 ? readJson(path.join(dir, files[files.length - 2]), { items: [] }) : { items: [] };
      best = { items: data.items ?? [], year: Number(y), scoredCount,
        snapshotDate: data.date ?? files[files.length - 1].replace(".json", ""),
        prevItems: prevData.items ?? [],
        prevDate: prevData.date ?? (files.length > 1 ? files[files.length - 2].replace(".json", "") : null) };
    }
  }
  const archive = {};
  const archDir = path.join(root, "data", "archive");
  for (const f of existsSync(archDir) ? readdirSync(archDir) : []) {
    if (/^\d{4}\.json$/.test(f)) archive[Number(f.slice(0, 4))] = readJson(path.join(archDir, f), { items: [] }).items ?? [];
  }
  // Shared news posted-state: a story posted via the rotation counts as
  // posted for publish-news too, and vice versa. Merge both files so a
  // story can never repeat inside a week through either door.
  const publishedNews = readJson(path.join(root, "data", "published.json"), { posted: {} });
  publishedNews.posted ??= {};
  const publishedContent = readJson(path.join(root, "data", "published-content.json"), { posted: {} });
  for (const key of Object.keys(publishedContent.posted ?? {})) {
    const m = key.match(/^news:\d{4}-\d{2}-\d{2}:news:(.+)$/);
    if (m) publishedNews.posted[m[1]] ??= publishedContent.posted[key];
  }
  const cutoff = Date.now() - 14 * 86400000;
  const recent = Object.values(publishedContent.posted ?? {}).filter((r) => r.at && Date.parse(r.at) >= cutoff);
  return { ...best, archive, arcs: loadArcFacts(root),
    recentEntities: recent.flatMap((r) => r.entities ?? []),
    recentImages: recent.map((r) => r.image).filter(Boolean),
    characters: readJson(path.join(root, "data", "characters.json"), { items: [] }).items ?? [],
    studios: readJson(path.join(root, "data", "studios.json"), { items: [] }).items ?? [],
    news: readJson(path.join(root, "data", "news.json"), { items: [] }).items ?? [],
    publishedNews };
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes("--help") || args.includes("-h")) {
    console.log("Usage: node scripts/publish-content.mjs [--dry-run] [--slot=0|1|2] [--date=YYYY-MM-DD] [--simulate=7] [--channels=bluesky,discord,telegram,xpack]");
    return;
  }
  const known = /^--(dry-run|slot=|date=|simulate=|channels=)/;
  const unknown = args.filter((a) => a.startsWith("--") && !known.test(a));
  if (unknown.length) { console.error(`Unknown arg(s): ${unknown.join(", ")} — refusing to publish.`); process.exit(2); }
  const arg = (name) => args.find((a) => a.startsWith(`--${name}=`))?.split("=")[1];
  const dry = args.includes("--dry-run");
  const channels = (arg("channels") ?? "bluesky,discord,telegram,xpack").split(",").map((c) => c.trim()).filter(Boolean);
  const date = arg("date") ? new Date(`${arg("date")}T12:00:00Z`) : new Date();
  const ctx = loadContext();
  const simulate = Number(arg("simulate") ?? 0);
  if (simulate > 0) {
    // Simulate posted-state too: news picks mark themselves posted, so
    // a 7-day run proves no story repeats inside the week.
    const simCtx = { ...ctx, recentEntities: [...(ctx.recentEntities ?? [])], recentImages: [...(ctx.recentImages ?? [])],
      publishedNews: { posted: { ...(ctx.publishedNews.posted ?? {}) } } };
    for (let d = 0; d < simulate; d++) {
      const day = new Date(date.getTime() + d * 86400000);
      for (let slot = 0; slot < 3; slot++) {
        const { type, cycle } = rotationFor(day, slot);
        const post = buildPost(type, simCtx, day, cycle);
        console.log(`${day.toISOString().slice(0, 10)} slot${slot} [${post?.calendarType ? `${type}->${post.type}` : type}] ${post ? post.title : "NO POST (data missing)"}`);
        if (post) {
          console.log(formatBluesky(post).split("\n").map((l) => `  | ${l}`).join("\n"));
          console.log(`  | image: ${post.image} aspect ${post.imageAspect ? `${post.imageAspect.width}:${post.imageAspect.height}` : "default"}`);
          simCtx.recentEntities.push(...(post.entities ?? []));
          if (post.image) simCtx.recentImages.push(post.image);
          if (post.type === "news") simCtx.publishedNews.posted[post.id.replace(/^news:/, "")] = { simulated: true };
        }
      }
    }
    return;
  }
  const slot = arg("slot") != null ? Number(arg("slot")) : slotForHour(date.getUTCHours());
  const { type, cycle } = rotationFor(date, slot);
  const post = buildPost(type, ctx, date, cycle);
  if (!post) { console.error(`No post built for ${type} — data missing, refusing to fake it.`); process.exit(1); }
  const key = `${type}:${date.toISOString().slice(0, 10)}:${post.id}`;
  console.log(`Pick: [${post.calendarType ? `${type}->${post.type}` : type}] ${post.title}`);
  if (dry) {
    console.log(JSON.stringify({ key, channels, image: post.image ?? null,
      bluesky: formatBluesky(post), discord: formatDiscord(post),
      telegram: post.image ? { route: "/send-photo", caption: formatTelegram(post) } : { route: "/notify", text: formatTelegram(post) },
      xpack: formatXPack(post) }, null, 1));
    return;
  }
  const pubPath = path.join(process.cwd(), "data", "published-content.json");
  const published = readJson(pubPath, { posted: {} });
  if (published.posted[key]) { console.log(`Already posted ${key} — idempotent skip.`); return; }
  const done = await publishItem(post, channels);
  if (done.length) {
    published.posted[key] = { channels: done, at: new Date().toISOString(), title: post.title, entities: post.entities ?? [], image: post.image ?? null };
    writeFileSync(pubPath, JSON.stringify(published, null, 1));
    console.log(`published-content.json updated: ${done.join(",")}`);
    if (post.type === "news") {
      // Keep the shared news ledger in sync for publish-news.mjs.
      const newsPubPath = path.join(process.cwd(), "data", "published.json");
      const newsPub = readJson(newsPubPath, { posted: {} });
      newsPub.posted ??= {};
      newsPub.posted[post.id.replace(/^news:/, "")] = { channels: done, at: new Date().toISOString(), title: post.title };
      writeFileSync(newsPubPath, JSON.stringify(newsPub, null, 1));
      console.log("published.json updated (shared news state)");
    }
  }
  if (done.length < channels.length) process.exit(1);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(e.message); process.exit(1); });
}
