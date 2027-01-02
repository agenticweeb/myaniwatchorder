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
import { formatBluesky, formatDiscord, formatTelegram, formatXPack, importanceScore, isLowSignalNews, pickUnposted, publishItem, shortenWords, structureFor } from "./publish-news.mjs";
import { FILLER_FACTS, isoWeek } from "./debate-pack.mjs";

const SITE = "https://aniwatchorder.cc";
// Weekly calendar (Mon..Sun x 3 slots). News = 2/21 slots, under 1/3 cap,
// and only posts if importance clears NEWS_THRESHOLD (else trending fills).
export const CALENDAR = [
  ["top10", "character-duel", "news"],        // Mon
  ["niche-genre", "roulette", "hidden-gem"],  // Tue
  ["episode-war", "studio-wars", "countdown"],// Wed
  ["best-rated", "worst-rated", "news"],      // Thu
  ["court", "oshi", "forecast"],             // Fri
  ["nostalgia", "time-cost", "debate"],       // Sat
  ["panic", "filler-shame", "hot-take"],      // Sun
];
export const TYPES = [...new Set([...CALENDAR.flat(), "tier-list", "daily-game", "fav-vs-score", "genre-clash"])]; // tier/game = fallback-only filler family
/** Filler-family formats share one weekly budget: max 4 of any 21
 *  posts. Court max 1 of 21. Fallbacks must spend unused families. */
export const FILLER_FAMILY = ["filler-shame", "roulette", "tier-list", "time-cost", "daily-game", "debate"];
export const FILLER_CAP_21 = 4;
export const COURT_CAP_21 = 1;
export const NEWS_THRESHOLD = 65;
/** Older than 96h only if genuinely big: <7d + importance >= 80
 *  scored at publish time (recency decay must not bury a final season). */
export const NEWS_BIG_THRESHOLD = 80;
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
  [/^The Laid-Off Cheat-Granting Mage.*/i, "Laid-Off Cheat Mage"],
  [/^Steel Ball Run.*1st STAGE/i, "Steel Ball Run (JoJo)"],
  [/^STEEL BALL RUN.*/i, "Steel Ball Run (JoJo)"],
];
export function shortTitle(t, max = 52) {
  let clean = String(t ?? "Untitled").replace(/\s+/g, " ").replace(/\s*-{2,}\s*/g, " — ").replace(/\s*\(\d{4}\)\s*$/, "").trim();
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
/** Grammar: "an 85% show", "a 72% show" (8x/11/18 take "an"). */
export const articleFor = (n) => (/^(8\d|11|18)/.test(String(n)) ? "an" : "a");
/** Rotate template variants so skeletons don't read as one bot stamp. */
const variant = (pool, cycle, salt = 0) => pool[(((cycle + salt) % pool.length) + pool.length) % pool.length];
const isSequel = (i) => /\b(Season|Part|Cour)\s*[2-9]\b|\b(2nd|3rd|4th|5th)\s+Season\b/i.test(titleOf(i))
  || (i?.relations?.edges ?? []).some((e) => e.relationType === "PREQUEL");
/** Premise for unknown titles: curated genre-combo lines, varied by
 *  item seed so two Drama picks never read as one template. Snapshot
 *  carries no synopsis; combo + season + format is the honest pitch. */
const CURATED_PREMISES = [
  [/re:zero/i, "time-loop fantasy: death resets the day, not the trauma"],
  [/frieren/i, "an elf mage outlives the hero party and learns what time costs"],
  [/mushoku tensei/i, "reincarnation fantasy with a full second life to get right"],
  [/bleach/i, "Soul Reapers, sword releases, and a war arc"],
  [/black clover/i, "magic knights, rival captains, tournament energy"],
  [/jujutsu kaisen/i, "sorcerers fighting curses with binding vows and bad odds"],
  [/steel ball run/i, "a JoJo horse race across America for a holy corpse"],
  [/oshi no ko/i, "idols, acting, and revenge inside the entertainment industry"],
  [/medalist/i, "figure skating: a coach and a kid chasing nationals"],
  [/golden kamuy/i, "a treasure hunt across post-war Hokkaido"],
  [/rascal does not dream/i, "romance where adolescent syndrome turns feelings literal"],
  [/apothecary diaries/i, "a poison-tasting apothecary solving palace cases"],
  [/spy x family/i, "a fake family: spy dad, assassin mum, telepath kid"],
  [/demon slayer/i, "sword forms, demons, and a brother protecting his sister"],
  [/one piece/i, "pirates chasing the One Piece across the Grand Line"],
  [/naruto/i, "ninja villages, rivalries, and a war arc"],
  [/dragon ball/i, "martial-arts tournaments escalating into planet-level fights"],
  [/gintama/i, "samurai comedy in an Edo occupied by aliens"],
  [/attack on titan/i, "humanity behind walls, Titans outside them"],
  [/chainsaw man/i, "devil hunters, contracts, and a kid who wants a normal life"],
  [/vinland saga/i, "Vikings, revenge, and what violence leaves behind"],
  [/mob psycho/i, "a psychic kid trying not to explode emotionally"],
  [/haikyu/i, "high-school volleyball, rival teams, match-point tension"],
  [/journal with witch/i, "a novelist and her orphaned niece learning to live together"],
  [/witch hat atelier/i, "a girl apprenticed to a witch, drawing magic into being"],
  [/nippon sangoku/i, "three rival nations fighting over a fractured Japan"],
  [/laid-off cheat/i, "a fired mage building a slower second life"],
  [/adored villainess|villainess is adored/i, "a villainess romance where the prince chooses her anyway"],
  [/ramparts of ice/i, "shy students thawing out through first love and friendship"],
  [/student council has its holes/i, "student-council ecchi comedy, exactly as advertised"],
  [/blue box/i, "badminton, basketball, and living under one roof"],
  [/false memory/i, "memory, identity, and what cannot be trusted"],
  [/sentenced to be a hero/i, "condemned heroes forced to fight as punishment"],
  [/daemons of the shadow realm/i, "twins, daemons, and a village hiding the truth"],
  [/smoking behind the supermarket/i, "two adults, a supermarket back door, and a slow romance"],
  [/you and i are polar opposites/i, "an outgoing girl and a quiet boy figuring out dating"],
  [/marriagetoxin/i, "an assassin who must marry or his clan chooses for him"],
  [/overgeared/i, "a luckless gamer grinding a VR world into real power"],
  [/chainsmoker cat/i, "a chain-smoking catgirl roommate comedy"],
  [/firefly wedding/i, "a dying noblewoman hires her assassin as a husband"],
  [/cosmic princess kaguya/i, "a moon princess turns streamer in a virtual world"],
  [/fool night/i, "a dying world where people become plants for oxygen"],
  [/sparks of tomorrow/i, "inventors chasing a lost electrical age"],
  [/love unseen beneath/i, "a blind girl and the boy who keeps showing up"],
  [/inept villainess/i, "body-swapped villainess court intrigue"],
  [/tune in to the midnight heart/i, "a boy hunting the anonymous radio voice he fell for"],
  [/shiboyugi/i, "death games played for prize money and survival"],
  [/black torch/i, "a ninja bonded to a monstrous black cat spirit"],
  [/hell's paradise/i, "a ninja and an executioner hunting the elixir of life"],
  [/saga of tanya/i, "a salaryman reborn as a ruthless child soldier-mage"],
  [/classroom of the elite/i, "elite-school rankings, manipulation, and cold strategy"],
  [/wistoria/i, "a magicless swordsman climbing a mage academy tower"],
  [/cyberpunk: edgerunners/i, "Night City mercs burning bright and fast"],
  [/fate\/strange fake/i, "a broken Holy Grail War in America"],
  [/dr\. stone/i, "science rebuilding civilisation from stone"],
  [/fire force/i, "firefighters fighting spontaneous human combustion"],
  [/exiled heavy knight/i, "an exiled knight gaming a broken class system"],
  [/jack-of-all-trades/i, "a kicked-out jack-of-all-trades building his own party"],
  [/gals can't be kind/i, "gal classmates teasing the otaku they secretly like"],
  [/i made friends with the second prettiest/i, "a loner befriends the class beauty's best friend"],
  [/angel next door/i, "neighbours, home cooking, and a slow-burn romance"],
  [/warrior princess and the barbaric king/i, "a warrior princess captured by the king she underestimated"],
  [/hell mode/i, "a hardcore gamer grinding the hardest difficulty for real"],
  [/trapped in a dating sim/i, "a mob character surviving an otome-game world"],
  [/reincarnated as a sword/i, "a man reborn as a sword, adopted by a cat-girl"],
  [/skeleton knight/i, "a gamer stuck as an overpowered skeleton knight"],
  [/chained soldier/i, "a boy turned into a living weapon for an all-women unit"],
  [/farming life in another world/i, "slow farming, a growing village, zero hurry"],
];
const GENRE_CONCRETE = {
  Action: "fights drive the plot", Romance: "the relationship is the plot",
  Comedy: "jokes first, plot second", Drama: "character fallout carries it",
  Fantasy: "a secondary world with its own rules", Horror: "threat and dread, not jump-scare filler",
  Sports: "training, rivals, and match arcs", Mecha: "pilots in giant machines",
  Psychological: "mind games and unreliable motives", "Slice of Life": "everyday life, low stakes, specific people",
  Supernatural: "the impossible intrudes on normal life", "Sci-Fi": "future tech with human consequences",
  Adventure: "a journey with destinations", Mystery: "a case to solve each arc",
  Thriller: "escalating danger and deadlines", Ecchi: "fan-service comedy, know what you clicked",
};
function premise(i) {
  const curated = CURATED_PREMISES.find(([re]) => re.test(titleOf(i)))?.[1];
  const genres = (i?.genres ?? []).slice(0, 2);
  const season = i?.season && i?.seasonYear ? `${i.season[0]}${i.season.slice(1).toLowerCase()} ${i.seasonYear}` : "";
  const fmt = i?.format ? (i.format === "MOVIE" ? "movie" : i.format) : "";
  const tags = [season, fmt].filter(Boolean).join(" ");
  if (curated) return tags ? `${curated} (${tags})` : curated;
  const concrete = GENRE_CONCRETE[genres[0]]
    || (genres.length ? `${genres.join(" + ")} anime` : "anime");
  const label = genres.length ? `${genres.join(" + ")}: ${concrete}` : concrete;
  return tags ? `${label} (${tags})` : label;
}
const whyTonight = (i) => {
  if (i?.format === "MOVIE") return "One sitting, no episode commitment.";
  if (isSequel(i)) return "Catch up on S1 first; this entry assumes it.";
  const g = (i?.genres ?? [])[0];
  const lines = {
    Sports: "Queue it before a real match.", Horror: "Queue it after dark.",
    Comedy: "Queue it for a brain-off hour.", Drama: "Save it for a quiet night in.",
    Action: "Queue it when you want momentum.", Romance: "Save it for a soft evening.",
  };
  return lines[g] ?? "Start at episode 1; no prequel needed.";
};
/** Premise + sequel warning as one lead clause so formatter shrink
 *  can't amputate the warning or the numbers after it. */
const capitalise = (t) => t ? t[0].toUpperCase() + t.slice(1) : t;
const premiseLead = (i, salt = 0) =>
  `${capitalise(premise(i, salt * 7 + 1))}${isSequel(i) ? " — sequel, start at S1" : ""}.`;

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
/** 14-day entity+image cooldown: same franchise/card never headlines
 *  twice inside two weeks across formats (Shippuden x3 was slop). */
const asSet = (v) => new Set(v ?? []);
export const canonicalEntity = (name) => slugify(shortTitle(String(name ?? ""), 60)
  .replace(/\s+(Season|Part|Cour)\s+\d+.*$/i, "")
  .replace(/\s+\d+(st|nd|rd|th)\s+Season.*$/i, "")
  .replace(/\s+TYBW$/i, "").replace(/\s*\([^)]*\)\s*$/g, "").trim())
  .replace(/^dragon-ball-(z|super|gt|kai)$/, "dragon-ball")
  .replace(/^naruto-shippuden$/, "naruto").replace(/-\d+(st|nd|rd|th)-stage$/, "");
export const entityKeyForItem = (i) => canonicalEntity(titleOf(i));
/** Idempotent key: stored mentions are already canonical slugs.
 *  Re-canonicalising a slug through shortTitle mangles it into a
 *  different key (Steel Ball Run leak) — slugs pass through with
 *  only the franchise-alias folds applied. */
export const canonicalKey = (x) => {
  const v = String(x ?? "");
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v)) return canonicalEntity(v) || v;
  return v.replace(/^dragon-ball-(z|super|gt|kai)$/, "dragon-ball")
    .replace(/^naruto-shippuden$/, "naruto")
    .replace(/-(season|part|cour)-\d+.*$/, "")
    .replace(/-\d+(st|nd|rd|th)-season.*$/, "")
    .replace(/-tybw$/, "").replace(/-\d+(st|nd|rd|th)-stage$/, "");
};
export const MAX_FRANCHISE_PER_WEEK = 2;
/** Rolling headline ledger: last 20 posts (this slot makes 21).
 *  Mentions count, chart mentions included; a franchise already in
 *  the current Top 10 reserves one appearance for that chart, so a
 *  fallback can never spend the chart's slot and create a third. */
export function recentPostsOf(ctx) {
  if (Array.isArray(ctx.recentPosts)) return ctx.recentPosts.slice(-20);
  return (ctx.recentEntities ?? []).length
    ? [{ mentions: ctx.recentEntities, headlineEntities: ctx.lastHeadlineEntities ?? [] }] : [];
}
export function entityCounts(ctx) {
  const counts = new Map();
  for (const post of recentPostsOf(ctx)) {
    for (const e of new Set((post.mentions ?? post.entities ?? []).map(canonicalKey))) {
      counts.set(e, (counts.get(e) ?? 0) + 1);
    }
  }
  return counts;
}
export function top10EntitySet(ctx) {
  if (ctx._top10Entities) return ctx._top10Entities;
  return new Set(scored(ctx.items ?? []).sort((a, b) => b.averageScore - a.averageScore || b.popularity - a.popularity)
    .slice(0, 10).map(entityKeyForItem));
}
export function lastHeadlineSet(ctx) {
  const posts = recentPostsOf(ctx);
  return new Set((ctx.lastHeadlineEntities ?? posts[posts.length - 1]?.headlineEntities ?? [])
    .map(canonicalKey));
}
/** Eligible headline/mention: not adjacent, and existing + this post
 *  + reserved chart appearance never exceeds the max-2 cap. */
export function entityEligible(ctx, key, { headline = true, reserveChart = true } = {}) {
  const k = canonicalKey(key);
  if (headline && lastHeadlineSet(ctx).has(k)) return false;
  const reserve = reserveChart && top10EntitySet(ctx).has(k) ? 1 : 0;
  return (entityCounts(ctx).get(k) ?? 0) + 1 + reserve <= MAX_FRANCHISE_PER_WEEK;
}
function pickAvoid(ctx, pool, cycle, keyFn, imageFn = null, strictCap = false) {
  if (!pool.length) return null;
  const counts = entityCounts(ctx);
  const recentI = asSet(ctx.recentImages);
  const start = ((cycle % pool.length) + pool.length) % pool.length;
  const ordered = pool.map((_, k) => pool[(start + k) % pool.length]);
  for (const cap of strictCap ? [MAX_FRANCHISE_PER_WEEK - 1] : [0, MAX_FRANCHISE_PER_WEEK - 1]) {
    const hit = ordered.find((cand) => {
      const k = canonicalKey(keyFn(cand));
      return (counts.get(k) ?? 0) <= cap && entityEligible(ctx, k)
        && !(imageFn && recentI.has(imageFn(cand)));
    });
    if (hit) return hit;
  }
  return null;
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
  const recentTypes = ctx.recentTypes ?? [];
  const windowTypes = recentTypes.slice(-20); // rolling 21-post window incl. this slot
  const fillerCount = windowTypes.filter((t) => FILLER_FAMILY.includes(t)).length;
  const courtCount = windowTypes.filter((t) => t === "court").length;
  const tried = ctx._triedTypes ?? [];
  const fallback = (name) => {
    const p = buildPostInner(name, { ...ctx, _triedTypes: [...tried, type, name] }, date, cycle);
    return p ? { ...p, type: p.type ?? name, calendarType: type } : null;
  };
  // Fallbacks spend UNUSED families first: never stack filler/court
  // (caps 4/21 and 1/21), never repeat a type already in the window
  // while an unused format can build. Preferred lists only tie-break.
  const fallbackDistinct = (preferred = []) => {
    // Non-calendar families first: fallbacks must not steal a scheduled
    // slot later in the week or spend the filler/court budgets.
    const pool = ["most-favourited", "trending", "start-cold", "archive-era",
      "fav-vs-score", "genre-clash", "best-rated", "debate", "niche-genre", "worst-rated", "oshi",
      "character-duel", "studio-wars", "episode-war", "hidden-gem",
      "tier-list", "daily-game", "roulette", "filler-shame", "time-cost", "court"];
    const capped = (n) => (FILLER_FAMILY.includes(n) && fillerCount >= FILLER_CAP_21)
      || (n === "court" && courtCount >= COURT_CAP_21)
      || (n === "hidden-gem" && windowTypes.includes("hidden-gem"));
    void preferred; // legacy call-site hints; family budgets outrank them
    const candidates = pool.filter((n) => n !== type && !tried.includes(n) && !capped(n));
    const unused = candidates.filter((n) => !windowTypes.includes(n));
    const reused = candidates.filter((n) => windowTypes.includes(n));
    for (const name of [...unused, ...reused]) {
      const post = fallback(name);
      if (post && !capped(post.type)) return post;
    }
    return null;
  };
  // Scheduled slot itself obeys the caps: a 5th filler-family or 2nd
  // court post in 21 rotates to an unused distinct family instead.
  if ((FILLER_FAMILY.includes(type) && fillerCount >= FILLER_CAP_21)
    || (type === "court" && courtCount >= COURT_CAP_21)) {
    return fallbackDistinct();
  }
  const { items = [], year = date.getUTCFullYear(), characters = [], studios = [],
    news = [], publishedNews = { posted: {} }, archive = {}, arcs = FALLBACK_ARCS } = ctx;
  // Source dated once, small, at the foot — not cluttering every hook.
  const compactDate = (iso) => {
    const m = String(iso ?? "").match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? `${Number(m[3])} ${["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][Number(m[2]) - 1]}` : null;
  };
  void compactDate;
  // Source date lives on the card only, never in captions.
  const sourceLine = null;
  const scope = `of ${year}'s tracked slate`;
  const skippableArcs = arcs.filter((a) => a.importance === "skippable");
  const recommendedArcs = arcs.filter((a) => a.importance === "recommended");
  const top = scored(items).sort((a, b) => b.averageScore - a.averageScore || b.popularity - a.popularity);
  const base = { type, source: "AniList", category: "other", attribution: false, sourceLine, cta: "Chart" };
  switch (type) {
    case "news": {
      // Casting/visual/streaming filler never takes the news slot.
      // Stale small news is not news; a big story under 7 days still is.
      const fresh = (n) => {
        const ageH = (date.getTime() - new Date(n.publishedAt).getTime()) / 3600000;
        if (!Number.isFinite(ageH) || ageH < 0) return false;
        // Freshness floor: <=96h always eligible; 96h-7d only for a
        // genuinely big story (final season / major renewal scale).
        return ageH <= 96 || (ageH < 7 * 24 && importanceScore(n, new Date(n.publishedAt)) >= NEWS_BIG_THRESHOLD);
      };
      const eligible = news.filter((n) => !isLowSignalNews(n) && fresh(n)
        && (!n.franchiseSlug || entityEligible(ctx, n.franchiseSlug)));
      const item = pickUnposted(eligible, publishedNews, date);
      if (!item || importanceScore(item, date) < NEWS_THRESHOLD) {
        return fallbackDistinct(["filler-shame", "court", "daily-game", "roulette"]);
      }
      // Thicken thin wire copy: stakes + date/studio/premiere pulled
      // from the summary itself; specific take when summary is thin.
      const text = `${item.title} ${item.summary ?? ""}`;
      const premiere = text.match(/\b(?:premieres?|broadcasts?|airs?|debuts?|returns?|begins?)\b[^.]{0,40}?\b(January|February|March|April|May|June|July|August|September|October|November|December)\s*\d{0,2}(?:,?\s*20\d\d)?/i)?.[0];
      const studio = text.match(/\b(?:studio|animated by|animation by)\s+([A-Z][\w.&' -]{1,28}?)(?=[.,;]|\s+(?:will|is|has|announced|revealed)\b)/)?.[1]?.trim();
      const stakes = /final season/i.test(text) ? "Endgame confirmed — catch-up clock is real."
        : /spin-?off/i.test(text) ? "Spin-off: franchise branching, new entry point."
        : item.category === "renewal" ? "Renewal locked — catch-up window has a deadline."
        : item.category === "trailer" ? "Judge the animation now, not the poster."
        : item.category === "delay" ? "Delay hurts; a rushed season hurts longer."
        : "Worth knowing before the timeline spoils it.";
      const detail = [premiere ? `Premiere detail: ${premiere}.` : null,
        studio ? `Studio: ${studio}.` : null].filter(Boolean).join(" ");
      const thin = (item.summary ?? "").trim().length < 70;
      const punct = (t) => (t && !/[.!?]$/.test(t.trim()) ? `${t.trim()}.` : t?.trim());
      // Stakes first so formatter shrink never amputates the take.
      const summary = [thin || !premiere ? stakes : null, detail, punct(item.summary)]
        .filter(Boolean).join(" ").replace(/\s+/g, " ");
      return { ...item, summary, type, attribution: true, sourceLine: null, entities: item.franchiseSlug ? [item.franchiseSlug] : [], id: `news:${item.id}`, imageAspect: { width: 16, height: 9 } };
    }
    case "best-rated": {
      const i = pickAvoid(ctx, top.slice(0, 10), cycle, entityKeyForItem, null, true); if (!i) return null;
      const rank = top.indexOf(i) + 1;
      return { ...base, id: `best:${i.id}`, entities: [entityKeyForItem(i)],
        hook: rank === 1
          ? variant([`👑 #1 ${scope}`, `The ${year} chart has a leader`, `Top of ${year}'s tracked slate`], cycle)
          : variant([`👑 #${rank} ${scope}`, `#${rank} on the ${year} chart`, `Near the top of ${year}'s tracked slate`], cycle),
        title: `#${rank} ${short(titleOf(i))} — ${i.averageScore}% on AniList`,
        summary: `${premiseLead(i, cycle)} ${num(i.popularity)} tracking, ${num(i.favourites)} favourites.`,
        url: `${SITE}/charts/${year}`, ...cardImg(`year=${year}&view=top-rated`),
        question: rank === 1 ? variant(["What would knock it off the top?", "Which show is coming for this crown?"], cycle) : variant(["How high does this climb?", "What is keeping it off #1?"], cycle) };
    }
    case "worst-rated": {
      const worstPool = scored(items).sort((a, b) => a.averageScore - b.averageScore || b.popularity - a.popularity).slice(0, 8);
      const i = pickAvoid(ctx, worstPool, cycle, entityKeyForItem, null, true); if (!i) return null;
      const isBottom = worstPool[0]?.id === i.id;
      return { ...base, id: `worst:${i.id}`, entities: [entityKeyForItem(i)],
        hook: isBottom
          ? variant([`🗑️ Bottom of ${year}'s tracked slate`, `Lowest score ${scope}`, "Someone greenlit this"], cycle)
          : variant([`🗑️ Near the bottom of ${year}'s tracked slate`, `One of the lowest scores ${scope}`, "Someone greenlit this"], cycle),
        title: `${short(titleOf(i))} — ${i.averageScore}% on AniList`,
        summary: `${num(i.popularity)} people still showed up anyway. ${premiseLead(i, cycle)} Loyalty or a group project gone wrong.`,
        url: `${SITE}/charts/${year}`, ...coverImg(i),
        question: variant(["What went wrong here?", "Who's defending this one, and with what evidence?"], cycle) };
    }
    case "niche-genre": {
      const genre = GENRES[((cycle % GENRES.length) + GENRES.length) % GENRES.length];
      const nichePool = scored(items, 1000).filter((x) => (x.genres ?? []).slice(0, 2).includes(genre))
        .sort((a, b) => b.averageScore - a.averageScore || b.popularity - a.popularity);
      const i = pickAvoid(ctx, nichePool.slice(0, 5), cycle, entityKeyForItem, null, true);
      if (!i || i.averageScore < 75) return null; // weak genre leader is not a post
      const runner = nichePool.find((x) => x.id !== i.id && x.averageScore <= i.averageScore);
      const margin = runner ? i.averageScore - runner.averageScore : null;
      return { ...base, id: `niche:${genre}:${i.id}`, entities: [entityKeyForItem(i)], cta: "Discover",
        hook: nichePool[0]?.id === i.id
          ? variant([`🎯 Best ${genre}, ${year} slate`, `${genre} champion, ${year} slate`, `Leading ${genre}, ${year} slate`], cycle)
          : variant([`🎯 Top-tier ${genre}, ${year} slate`, `${genre} contender, ${year} slate`, `Near the top of ${genre}, ${year} slate`], cycle),
        title: `${short(titleOf(i), 40)} — ${i.averageScore}%`,
        summary: `${premiseLead(i, cycle)} ${num(i.popularity)} tracking${runner ? `; runner-up ${short(titleOf(runner), 18)}, ${runner.averageScore}% (${margin}pt${margin >= 3 ? "" : ", coin flip"}).` : ""} ${whyTonight(i)}`,
        url: `${SITE}/discover`, ...coverImg(i),
        question: variant([`Missing ${genre} pick?`, `Slept-on ${genre} show?`], cycle) };
    }
    case "hidden-gem": {
      if ((ctx.recentTypes ?? []).includes("hidden-gem")) {
        return fallbackDistinct(["court", "daily-game", "tier-list", "time-cost"]);
      }
      const pool = scored(items, 1000).filter((i) => i.averageScore >= 82 && i.popularity < 40000)
        .sort((a, b) => b.averageScore - a.averageScore);
      const i = pickAvoid(ctx, pool.slice(0, 12), cycle, entityKeyForItem); if (!i) return null;
      // Six skeletons, seeded by item id: two gems in one week never
      // share hook, title shape, take, or question.
      const seed = cycle + Number(i.id ?? 0);
      const name = short(titleOf(i), 44);
      const gemHooks = ["💎 Hidden gem", "Unclaimed gem", "Under the radar", "Next obsession, unclaimed",
        "Gatekept, apparently", "Small crowd, loud scores"];
      const gemTitles = [
        `${name} — ${i.averageScore}%, barely watched`,
        `${name} at ${i.averageScore}% in near-silence`,
        `${articleFor(i.averageScore)} ${i.averageScore}% show, ${num(i.popularity)} tracking: ${name}`,
        `${name} — loved by the few (${i.averageScore}%)`,
        `Why is nobody on ${name}? ${i.averageScore}%`,
        `${name} is sitting at ${i.averageScore}% with a secret-sized crowd`,
      ];
      const gemTakes = [
        `only ${num(i.popularity)} tracking ${articleFor(i.averageScore)} ${i.averageScore}% show.`,
        `${num(i.favourites)} favourites, ${num(i.popularity)} tracking — the ratio says cult classic.`,
        `score says essential, crowd size says secret: ${num(i.popularity)} tracking.`,
        `the crowd is small, the score is loud. That gap is the whole pitch.`,
        `${num(i.favourites)} people claimed it. The rest of you are late.`,
        `the ${i.averageScore}% is doing cardio while the audience naps at ${num(i.popularity)}.`,
      ];
      const gemQuestions = ["What's keeping it small?", "Found it early?", "Your gatekept gem?",
        "Who else is hiding a pick like this?", "What finally gets it noticed?", "Early adopter or late to the party?"];
      return { ...base, id: `gem:${i.id}`, entities: [entityKeyForItem(i)], cta: "Gems",
        hook: variant(gemHooks, seed), title: variant(gemTitles, seed),
        summary: `${capitalise(variant(gemTakes, seed))} ${premiseLead(i, seed)} ${whyTonight(i, seed)}`,
        url: `${SITE}/charts/${year}`, ...coverImg(i),
        question: variant(gemQuestions, seed) };
    }
    case "most-favourited": {
      const pool = [...items].sort((a, b) => (b.favourites ?? 0) - (a.favourites ?? 0));
      const i = pickAvoid(ctx, pool.slice(0, 10), cycle, entityKeyForItem, null, true); if (!i) return null;
      return { ...base, id: `fav:${i.id}`, entities: [entityKeyForItem(i)],
        hook: pool[0]?.id === i.id
          ? variant([`❤️ Most favourited, ${year} slate`, "Hearts over scores", `Favourite leader, ${year} slate`], cycle)
          : variant([`❤️ Favourite-heavy, ${year} slate`, "Hearts over scores", `Near the top for favourites, ${year} slate`], cycle),
        title: `${short(titleOf(i), 40)} — ${num(i.favourites)} favourites`,
        summary: `${premiseLead(i, cycle)} ${i.averageScore ? `${i.averageScore}%, ` : ""}${num(i.popularity)} tracking.`,
        url: `${SITE}/charts/${year}`, ...coverImg(i),
        question: variant(["What earns a favourite slot on your list?", "Which show owns your favourite button?"], cycle) };
    }
    case "fav-vs-score": {
      const favPool = [...items].sort((a, b) => (b.favourites ?? 0) - (a.favourites ?? 0))
        .filter((i) => entityEligible(ctx, entityKeyForItem(i)));
      const scorePool = top.filter((i) => entityEligible(ctx, entityKeyForItem(i)));
      const favTop = favPool.find((i) => scorePool.some((x) => x.id !== i.id));
      const scoreTop = favTop ? scorePool.find((i) => i.id !== favTop.id) : null;
      if (!favTop || !scoreTop) return fallbackDistinct();
      return { ...base, id: `favscore:${favTop.id}:${scoreTop.id}`,
        entities: [entityKeyForItem(favTop), entityKeyForItem(scoreTop)], cta: "Chart",
        hook: variant(["❤️ Hearts vs scores", "Most loved is not highest rated", "Favourites tell another story"], cycle),
        title: `${short(titleOf(favTop), 34)} vs ${short(titleOf(scoreTop), 34)}`,
        summary: `${short(titleOf(favTop), 30)}: ${num(favTop.favourites)} AniList favourites at ${favTop.averageScore}%. ${short(titleOf(scoreTop), 30)}: ${scoreTop.averageScore}% with ${num(scoreTop.favourites)} favourites, ${year} slate.`,
        url: `${SITE}/charts/${year}`,
        ...versusCard("Hearts vs Scores", short(titleOf(favTop), 40), `${num(favTop.favourites)} favs - ${favTop.averageScore}%`,
          short(titleOf(scoreTop), 40), `${scoreTop.averageScore}% - ${num(scoreTop.favourites)} favs`,
          { ca: favTop.coverImage?.large, cb: scoreTop.coverImage?.large }),
        question: variant(["Which number do you trust?", "Hearts or averages — pick one."], cycle) };
    }
    case "genre-clash": {
      const leaders = GENRES.map((g) => ({ g, i: scored(items, 1000)
        .filter((x) => (x.genres ?? []).slice(0, 2).includes(g))
        .sort((a, b) => b.averageScore - a.averageScore || b.popularity - a.popularity)[0] }))
        .filter((x) => x.i && entityEligible(ctx, entityKeyForItem(x.i)));
      if (leaders.length < 2) return fallbackDistinct();
      const a = leaders[((cycle % leaders.length) + leaders.length) % leaders.length];
      const b = leaders.find((x) => x.g !== a.g && x.i.id !== a.i.id
        && Math.abs(x.i.averageScore - a.i.averageScore) <= 3) ?? leaders.find((x) => x.i.id !== a.i.id);
      if (!b) return fallbackDistinct();
      return { ...base, id: `genre:${a.g}:${b.g}:${a.i.id}:${b.i.id}`,
        entities: [entityKeyForItem(a.i), entityKeyForItem(b.i)], cta: "Discover",
        hook: variant(["🎯 Genre clash", "Best in genre, head to head", "Two lanes, one winner"], cycle),
        title: `${a.g}: ${short(titleOf(a.i), 44)} vs ${b.g}: ${short(titleOf(b.i), 44)}`,
        summary: `${a.g} ${a.i.averageScore}%: ${capitalise(premise(a.i).replace(/\s*\([^)]*\)$/, ""))}. ${b.g} ${b.i.averageScore}%: ${capitalise(premise(b.i).replace(/\s*\([^)]*\)$/, ""))}.`,
        url: `${SITE}/discover`,
        ...versusCard("Genre Clash", `${a.g}: ${short(titleOf(a.i), 44)}`, `${a.i.averageScore}% - ${num(a.i.popularity)} tracking`,
          `${b.g}: ${short(titleOf(b.i), 44)}`, `${b.i.averageScore}% - ${num(b.i.popularity)} tracking`,
          { ca: a.i.coverImage?.large, cb: b.i.coverImage?.large }),
        question: variant(["Which genre is winning this year?", "Your lane or the other lane?"], cycle) };
    }
    case "trending": {
      // Floor: 76%+ and 50k+ tracking. A 69% show is not a trend post.
      const pool = items.filter((x) => (x.popularity ?? 0) >= 50000 && (x.averageScore ?? 0) >= 76)
        .sort((a, b) => (b.trending ?? 0) - (a.trending ?? 0));
      const i = pickAvoid(ctx, pool.slice(0, 10), cycle, entityKeyForItem, null, true);
      if (!i) return fallbackDistinct(["filler-shame", "roulette", "court", "daily-game"]);
      const prev = (ctx.prevItems ?? []).find((x) => x.id === i.id);
      const delta = prev
        ? `Tracking jumped ${num(prev.popularity)} → ${num(i.popularity)} (${i.popularity >= prev.popularity ? "+" : ""}${num(i.popularity - prev.popularity)}) as the crowd piles in.`
        : `The crowd is piling in right now.`;
      return { ...base, id: `trend:${i.id}`, entities: [entityKeyForItem(i)],
        hook: variant(["📈 Trending right now", "The timeline found this one", "Momentum check"], cycle),
        title: pool[0]?.id === i.id ? `${short(titleOf(i))} is trending hard right now` : `${short(titleOf(i))} is picking up heat right now`,
        summary: `${premiseLead(i, cycle)} ${delta} ${i.averageScore}% with ${num(i.popularity)} tracking in the ${year} slate.`,
        url: `${SITE}/charts/${year}`, ...cardImg(`year=${year}&view=trending`),
        question: variant(["What's driving the spike?", "How long does this wave last?"], cycle) };
    }
    case "character-duel": {
      if (characters.length < 2) return null;
      const charPool = characters.slice(0, 40).filter((c) =>
        entityEligible(ctx, slugify(c.name)) && entityEligible(ctx, canonicalEntity(c.mediaTitle), { headline: false }));
      if (charPool.length < 2) return fallbackDistinct();
      const a = pickAvoid(ctx, charPool, cycle * 2, (c) => slugify(c.name));
      if (!a) return fallbackDistinct();
      const rivals = charPool.filter((c) => c.id !== a.id)
        .sort((x, y) => Math.abs(x.favourites - a.favourites) - Math.abs(y.favourites - a.favourites));
      const b = rivals[0];
      if (!b) return fallbackDistinct();
      return { ...base, id: `duel:${a.id}:${b.id}`, cta: "Characters",
        entities: [slugify(a.name), slugify(b.name), canonicalEntity(a.mediaTitle), canonicalEntity(b.mediaTitle)], headlineEntities: [slugify(a.name), slugify(b.name)],
        hook: variant(["⚔️ Character duel", "Photo-finish favourites race", `${num(Math.abs(a.favourites - b.favourites))} favourites of daylight`], cycle),
        title: `${a.name} (${num(a.favourites)} favourites) vs ${b.name} (${num(b.favourites)})`,
        summary: `${short(a.mediaTitle, 36)} vs ${short(b.mediaTitle, 36)} — ${num(Math.abs(a.favourites - b.favourites))} AniList character favourites apart. One fandom push flips this ranking.`,
        url: `${SITE}/charts/characters`, ...versusCard("Character Duel", a.name, `${num(a.favourites)} favs`, b.name, `${num(b.favourites)} favs`, { ca: a.image, cb: b.image, ta: short(a.mediaTitle, 40), tb: short(b.mediaTitle, 40) }),
        question: variant(["Who gets your favourite slot?", "Which fandom shows up louder?"], cycle) };
    }
    case "studio-wars": {
      if (studios.length < 2) return null;
      const pool20 = studios.slice(0, 20).filter((x) =>
        entityEligible(ctx, slugify(x.name)) && entityEligible(ctx, canonicalEntity(x.topTitle), { headline: false }));
      if (pool20.length < 2) return fallbackDistinct();
      const a = pickAvoid(ctx, pool20, cycle, (x) => slugify(x.name));
      const b = a ? pickAvoid(ctx, pool20.filter((x) => x.id !== a.id), cycle + 5, (x) => slugify(x.name)) : null;
      if (!a || !b) return fallbackDistinct();
      return { ...base, id: `studio:${a.id}:${b.id}`, cta: "Studios",
        entities: [slugify(a.name), slugify(b.name), canonicalEntity(a.topTitle), canonicalEntity(b.topTitle)], headlineEntities: [slugify(a.name), slugify(b.name)],
        hook: variant(["🏭 Studio wars", "Whose logo makes you sit down?", "Studio vs studio, numbers only"], cycle),
        title: `${a.name} vs ${b.name}`,
        summary: `${a.name}: ${num(a.favourites)} favourites, ${a.avgScore}% average${a.sampledTitles ? ` (n=${a.sampledTitles} titles)` : ""}. ${b.name}: ${num(b.favourites)} favourites, ${b.avgScore}% average${b.sampledTitles ? ` (n=${b.sampledTitles} titles)` : ""}.`,
        url: `${SITE}/charts/studios`, ...versusCard("Studio Wars", a.name, `${num(a.favourites)} favs - avg ${a.avgScore}%`, b.name, `${num(b.favourites)} favs - avg ${b.avgScore}%`, { ca: a.topCover, cb: b.topCover, ta: `Top: ${short(a.topTitle, 40)}`, tb: `Top: ${short(b.topTitle, 40)}` }),
        question: variant(["Whose logo seats you instantly?", "Trust blind: which studio?"], cycle) };
    }
    case "filler-shame": {
      const f = pickAvoid(ctx, FILLER_FACTS, cycle, (x) => canonicalEntity(x.name), (x) => card(`view=filler-shame&slug=${slugify(x.name)}`));
      if (!f) return fallbackDistinct(["court", "daily-game", "time-cost", "tier-list"]);
      return { ...base, source: f.verified ? "AnimeFillerList-verified via aniwatchorder.cc" : "Fan-mapped via aniwatchorder.cc",
        sourceLine: null,
        cta: "Hall",
        id: `filler:${f.name}`, entities: [canonicalEntity(f.name)],
        hook: variant(["🗑️ Filler hall of shame", "The filler receipt", "Skip-list royalty"], cycle),
        title: `${f.name} is ${f.pct}% filler — ${f.filler} of ${num(f.total)} episodes`,
        summary: `Skip it and reclaim ${f.hours} hours. ${{
          "One Piece": "G-8 stays; the other 83 skippable eps go.",
          "Bleach": "Bount goes first — 45 eps nobody has to defend.",
          "Detective Conan": "584 anime-original cases the manga never wrote.",
          "Naruto: Shippuden": "203 eps back — a full work week returned.",
          "Naruto": "90 eps back before the war even starts.",
        }[f.name] ?? `${f.name} fans: defend one arc or take the ${f.hours}h back.`}`,
        url: `${SITE}/charts/filler-hall-of-shame`, ...cardImg(`view=filler-shame&slug=${slugify(f.name)}`),
        question: variant(["Which filler arc do you defend anyway?", "What's your filler skip rule?"], cycle) };
    }
    case "debate": {
      // Own-data debate only: mapped filler numbers + the matched
      // Hall card for that exact franchise. No generic sub/dub filler.
      const debates = [
        { name: "One Piece", title: "One Piece: does G-8 stay in the watch order forever?",
          summary: "94 filler (8.0%) in 1,168 checked eps, 83 skippable (7.1%), 1,085 core + recommended — and 11 G-8 episodes everyone tells you to keep. Eps 1,169–1,180 aired, unchecked. Filler is filler, or G-8 is the exception?",
          question: "Keep G-8 forever, or skip every filler block on principle?" },
        { name: "Detective Conan", title: "Detective Conan: masterpiece at 47.7% filler?",
          summary: "584 of 1,225 mapped episodes are anime-original. Skipping them returns 233.6 hours — nearly half the series never happened in the manga.",
          question: "Does a series survive half of it being optional?" },
        { name: "Naruto: Shippuden", title: "Naruto: Shippuden: skip all 203 filler episodes?",
          summary: "203 of 500 mapped episodes are filler, 40.6% of the run. Skipping returns 81.2 hours — a full work week of your life.",
          question: "Which Shippuden filler block, if any, earns its place?" },
        { name: "Bleach", title: "Bleach: is 44.5% filler the real final boss?",
          summary: "163 of 366 mapped episodes are filler. The Bount block alone runs 45 episodes before the canon war even gets going.",
          question: "Bount defenders: make the case, with episode numbers." },
      ];
      const d = pickAvoid(ctx, debates, cycle + isoWeek(date), (x) => canonicalEntity(x.name),
        (x) => card(`view=filler-shame&slug=${slugify(x.name)}`));
      if (!d) return fallbackDistinct();
      return { ...base, source: "aniwatchorder.cc/charts/filler-hall-of-shame", sourceLine: null, cta: "Hall",
        entities: [canonicalEntity(d.name)], id: `debate:${slugify(d.name)}:${isoWeek(date)}`,
        hook: variant(["🔥 Debate, with receipts", "Settle this with numbers", "The weekly argument"], cycle),
        title: d.title, summary: d.summary,
        url: `${SITE}/charts/filler-hall-of-shame`, ...cardImg(`view=filler-shame&slug=${slugify(d.name)}`),
        question: d.question };
    }
    case "daily-game": {
      const f = pickAvoid(ctx, FILLER_FACTS, cycle + 3, (x) => canonicalEntity(x.name));
      if (!f) return fallbackDistinct(["court", "daily-game", "time-cost", "tier-list"]);
      return { ...base, source: "aniwatchorder.cc/play", sourceLine: null, cta: "Play",
        entities: [canonicalEntity(f.name)], id: `game:${date.toISOString().slice(0, 10)}`,
        hook: variant(["🎮 Daily filler game", "Guess the filler %", "Five guesses, no spoilers"], cycle),
        title: `Guess: what % of ${f.name} is skippable filler?`,
        summary: `${num(f.total)} mapped episodes. Five guesses, higher or lower after each — most people overshoot first.`,
        url: `${SITE}/play`, ...cardImg(`view=play&slug=${slugify(f.name)}`),
        question: variant(["Drop your guess before you play.", "How close did you land?"], cycle) };
    }
    case "archive-era": {
      const years = Object.keys(archive).map(Number).sort((a, b) => a - b);
      if (!years.length) return null;
      const y = years[((cycle % years.length) + years.length) % years.length];
      const pool = scored(archive[y] ?? [], 1000).sort((a, b) => b.averageScore - a.averageScore);
      const i = pickAvoid(ctx, pool.slice(0, 12), 0, entityKeyForItem); if (!i) return null;
      const rank = pool.indexOf(i) + 1;
      return { ...base, id: `era:${y}:${i.id}`, entities: [entityKeyForItem(i)],
        sourceLine: null,
        hook: rank === 1 ? variant([`🕰️ ${y}, revisited`, `From the ${y} archive`, `Top of ${y}'s tracked slate`], cycle) : variant([`🕰️ ${y}, revisited`, `From the ${y} archive`, `#${rank} of ${y}'s tracked slate`], cycle),
        title: `#${rank} of ${y}: ${short(titleOf(i))} — ${i.averageScore}% on AniList`,
        summary: `${premiseLead(i, cycle)} ${num(i.popularity)} fans tracked it. How does it hold up against this year's slate?`,
        url: `${SITE}/charts/${y}`, ...cardImg(`year=${y}&view=top-rated`),
        question: variant([`What else from ${y} still holds up?`, `Where does ${y} rank among anime years?`], cycle) };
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
      const i = pickAvoid(ctx, pool.slice(0, 5), cycle, entityKeyForItem);
      if (!i) return fallbackDistinct(["filler-shame", "court", "daily-game", "tier-list"]);
      const when = new Date(i.nextAiringEpisode.airingAt * 1000);
      const hoursLeft = Math.max(1, Math.round((i.nextAiringEpisode.airingAt - nowSec) / 3600));
      const ep = i.nextAiringEpisode.episode ? `episode ${i.nextAiringEpisode.episode}` : "next episode";
      return { ...base, id: `countdown:${i.id}:${i.nextAiringEpisode.airingAt}`, entities: [entityKeyForItem(i)], cta: "Airing",
        hook: variant(["⏳ New episode inbound", "Countdown check", "Spoiler window closing"], cycle),
        title: `${short(titleOf(i))} ${ep} drops in about ${hoursLeft}h`,
        summary: `${premiseLead(i, cycle)} ${when.toUTCString().slice(0, 22)} UTC. ${num(i.popularity)} tracking${i.averageScore ? `, ${i.averageScore}% so far` : ""}.`,
        url: `${SITE}/discover`, ...coverImg(i),
        question: variant(["How are you dodging spoilers until then?", "Weekly watcher or season-end binger here?"], cycle) };
    }
    case "start-cold": {
      const pool = scored(items, 1000).filter((i) => !isSequel(i)
        && !(i.relations?.edges ?? []).some((e) => e.relationType === "PREQUEL"))
        .sort((a, b) => b.averageScore - a.averageScore);
      const i = pickAvoid(ctx, pool.slice(0, 12), cycle, entityKeyForItem); if (!i) return null;
      return { ...base, id: `cold:${i.id}`, entities: [entityKeyForItem(i)], cta: "Start cold",
        hook: variant(["🧊 Start cold tonight", "Episode 1 is the beginning", "No homework required"], cycle),
        title: `${short(titleOf(i))} — ${articleFor(i.averageScore)} ${i.averageScore}% show, no prequel debt`,
        summary: `${premiseLead(i, cycle)} No prequel debt, ${num(i.popularity)} already in. ${whyTonight(i)}`,
        url: `${SITE}/start-cold`, ...coverImg(i),
        question: variant(["What did you start cold recently?", "What's tonight's episode 1 for you?"], cycle) };
    }
    case "time-cost": {
      const pool = [...FILLER_FACTS].sort((a, b) => (a.total - a.filler) - (b.total - b.filler));
      const f = pickAvoid(ctx, pool, cycle, (x) => canonicalEntity(x.name));
      if (!f) return fallbackDistinct(["court", "daily-game", "time-cost", "tier-list"]);
      const eps = f.total - f.filler; const hours = Math.round(eps * 0.4 * 10) / 10;
      return { ...base, source: "aniwatchorder.cc/charts/time-cost", sourceLine: null,
        cta: "Time-cost", entities: [canonicalEntity(f.name)], id: `time:${f.name}`,
        hook: variant(["⏱️ Weekend binge math", "The honest catch-up cost", "Hours of your life, itemised"], cycle),
        title: `${f.name} filler-skipped: ${eps} episodes, about ${hours} hours`,
        summary: `Filler skipped, canon only. We did the math so you can lie to yourself accurately.`,
        url: `${SITE}/charts/time-cost`, ...cardImg(`view=time-cost&slug=${slugify(f.name)}`),
        question: variant(["How many days would this take you, honestly?", "What's your daily episode pace?"], cycle) };
    }
    case "top10": {
      if (top.length < 3) return null;
      const list = top.slice(0, 10);
      const prev = ctx.prevItems ?? [];
      const prevRank = new Map(scored(prev).sort((x, y) => y.averageScore - x.averageScore || y.popularity - x.popularity).map((x, i) => [x.id, i + 1]));
      const arrow = (item, rank) => {
        if (!prev.length) return "";
        const was = prevRank.get(item.id);
        if (was == null) return " NEW";
        // Unchanged rank gets no marker: " —" on every row cost 20
        // chars and forced name truncation in CI (test 187).
        return was > rank ? ` ▲${was - rank}` : was < rank ? ` ▼${rank - was}` : "";
      };
      const crowdKing = [...list].sort((a, b) => b.popularity - a.popularity)[0];
      // Exact season names: "Black Clover Season 2", never "Black
      // Clover", "S2", or a one-word amputation ("Journal").
      const exactName = (i) => {
        let t = titleOf(i).replace(/\s*\(\d{4}\)\s*$/, "").trim();
        const season = t.match(/\bSeason\s+\d+\b/i)?.[0]?.replace(/season/i, "Season");
        const part = t.match(/\bPart\s+\d+\b/i)?.[0];
        if (/^re:zero/i.test(t)) return `Re:ZERO${season ? ` ${season}` : ""}`;
        if (/^bleach/i.test(t)) return "BLEACH TYBW";
        if (/^frieren/i.test(t)) return `Frieren${season ? ` ${season}` : ""}`;
        if (/^mushoku tensei/i.test(t)) return `Mushoku Tensei${season ? ` ${season}` : ""}`;
        if (/^jujutsu kaisen/i.test(t)) return `Jujutsu Kaisen${season ? ` ${season}` : ""}${part ? ` ${part}` : ""}`;
        if (/^oshi no ko/i.test(t)) return `Oshi no Ko${season ? ` ${season}` : ""}`;
        if (/steel ball run/i.test(t)) return "Steel Ball Run";
        t = t.replace(/\s+-[^-]+-\s*/g, " ").replace(/\s+/g, " ").trim();
        if (t.includes(": ")) {
          const head = t.split(": ")[0];
          t = season && !head.includes(season) ? `${head} ${season}` : head;
        }
        if (season && !t.toLowerCase().includes(season.toLowerCase())) t = `${t} ${season}`;
        if (part && season && !t.includes(part)) t = `${t} ${part}`;
        return t;
      };
      const hook = `${year} Top 10`;
      const question = "Robbed?";
      const summaries = [
        `Crowd king ${exactName(crowdKing)}: ${num(crowdKing.popularity)} lists · aniwatchorder.cc/charts/${year}`,
        `aniwatchorder.cc/charts/${year}`,
      ];
      // Scores ride every row; caption keeps exact season names. Only if a
      // synthetic slate still overflows do non-season words shrink,
      // with the Season N suffix always preserved.
      const shrinkKeepSeason = (name, max) => {
        if (name.length <= max) return name;
        const suffix = name.match(/\s+(Season\s+\d+(?:\s+Part\s+\d+)?)$/i)?.[0] ?? "";
        const head = suffix ? name.slice(0, -suffix.length) : name;
        return `${shortenWords(head, Math.max(8, max - suffix.length))}${suffix}`;
      };
      // Trim elsewhere before names: crowd summary first, then movement
      // arrows. Exact season names shrink only as a last resort.
      const rowsFor = (withArrows) => list.map((i, k) =>
        `${k + 1} ${exactName(i)} ${i.averageScore}%${withArrows ? arrow(i, k + 1) : ""}`);
      const fits = (r, s) => `${hook}\n${r.join("\n")}\n${s}\n${question}`.length <= 300;
      let rows = rowsFor(true);
      let summary = summaries[1];
      for (const [withArrows, s] of [[true, summaries[0]], [true, summaries[1]], [false, summaries[1]]]) {
        const candidate = rowsFor(withArrows);
        if (fits(candidate, s)) { rows = candidate; summary = s; break; }
        rows = candidate; summary = s;
      }
      for (const max of [34, 30, 26, 22, 18]) {
        if (fits(rows, summary)) break;
        rows = list.map((i, k) => `${k + 1} ${shrinkKeepSeason(exactName(i), max)} ${i.averageScore}%`);
      }
      return { ...base, id: `top10:${list[0].id}`,
        entities: list.map(entityKeyForItem), headlineEntities: ["top10-chart"],
        sourceLine: null, cta: null, linkInCopy: false,
        hook, title: rows.join("\n"), summary,
        url: `${SITE}/charts/${year}`, ...cardImg(`year=${year}&view=top-rated${list[0].coverImage?.large ? `&ca=${encodeURIComponent(list[0].coverImage.large)}` : ""}`),
        question };
    }
    case "roulette": {
      const arc = pickAvoid(ctx, skippableArcs.filter((x) => x.eps >= 10).slice(0, 30), cycle + 1, (x) => canonicalEntity(x.franchiseName), (x) => card(`view=filler-shame&slug=${slugify(x.franchiseName)}`));
      if (!arc) return fallbackDistinct(["time-cost", "filler-shame", "court", "daily-game"]);
      return { ...base, source: "aniwatchorder.cc/charts/filler-hall-of-shame",
        id: `roulette:${arc.franchiseName}:${arc.arcName}`,
        sourceLine: null,
        cta: "Hall", entities: [canonicalEntity(arc.franchiseName)],
        hook: variant(["🎰 Filler roulette", "Spin your suffering", "Today's cursed arc"], cycle),
        title: `Today's cursed arc: ${arc.franchiseName} — ${short(arc.arcName, 44)} (${arc.eps} eps)`,
        summary: `${arc.hours}h skippable, one block. Endure or skip, coward.`,
        url: `${SITE}/charts/filler-hall-of-shame`,
        ...cardImg(`view=roulette&franchise=${encodeURIComponent(arc.franchiseName)}&arc=${encodeURIComponent(short(arc.arcName, 44))}&eps=${arc.eps}&hours=${arc.hours}${coverParam(ctx, arc.franchiseName)}`),
        question: variant(["Endure or skip? Screenshot it.", "Worst filler block you sat through?"], cycle) };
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
      if (pool.length < 2) return fallbackDistinct(["filler-shame", "court", "daily-game"]);
      const a = pickAvoid(ctx, pool, cycle, entityKeyForItem);
      const b = pickAvoid(ctx, pool.filter((x) => x.id !== a?.id), cycle + 3, entityKeyForItem);
      if (!a || !b || a.id === b.id) return fallbackDistinct(["filler-shame", "court", "daily-game"]);
      return { ...base, id: `epwar:${a.id}:${b.id}`, entities: [entityKeyForItem(a), entityKeyForItem(b)], cta: "Discover",
        hook: variant(["⚔️ Season-score duel", "Two heavyweights, one chart", "Score vs crowd size"], cycle),
        title: `${short(titleOf(a), 44)} vs ${short(titleOf(b), 44)}`,
        summary: `${a.averageScore}% (${num(a.popularity)} tracking) vs ${b.averageScore}% (${num(b.popularity)}), ${year} slate. ${Math.abs(a.averageScore - b.averageScore) <= 1 ? "One point or less apart — crowd size talks." : `${Math.abs(a.averageScore - b.averageScore)} points apart.`}`,
        url: `${SITE}/discover`,
        ...versusCard("Season-Score Duel", short(titleOf(a), 40), `${a.averageScore}% - ${num(a.popularity)} tracking`, short(titleOf(b), 40), `${b.averageScore}% - ${num(b.popularity)} tracking`, { ca: a.coverImage?.large, cb: b.coverImage?.large }),
        question: variant(["Whose season are you backing, and why?", "What breaks the tie for you?"], cycle) };
    }
    case "tier-list": {
      const arc = pickAvoid(ctx, skippableArcs.filter((x) => x.eps >= 10).slice(0, 30), cycle + 2, (x) => canonicalEntity(x.franchiseName), (x) => card(`view=filler-shame&slug=${slugify(x.franchiseName)}`));
      if (!arc) return fallbackDistinct(["time-cost", "filler-shame", "court", "daily-game"]);
      const sTier = recommendedArcs[0];
      return { ...base, source: "aniwatchorder.cc/charts/filler-hall-of-shame",
        id: `tier:${arc.franchiseName}:${arc.arcName}`,
        sourceLine: null, cta: "Hall",
        entities: [canonicalEntity(arc.franchiseName), ...(sTier ? [canonicalEntity(sTier.franchiseName)] : [])], headlineEntities: [canonicalEntity(arc.franchiseName)],
        hook: variant(["📊 Arc tier list", "Rank the filler", "S tier to F tier, fight"], cycle),
        title: `${arc.franchiseName} — ${short(arc.arcName, 40)}: F tier, no debate?`,
        summary: `${arc.eps} skippable eps, ${arc.hours}h. ${sTier ? `S-tier: ${sTier.franchiseName} ${sTier.arcName} (${sTier.eps} eps).` : ""}`,
        url: `${SITE}/charts/filler-hall-of-shame`,
        ...cardImg(`view=tier&franchise=${encodeURIComponent(arc.franchiseName)}&arc=${encodeURIComponent(short(arc.arcName, 44))}&eps=${arc.eps}&hours=${arc.hours}${sTier ? `&s=${encodeURIComponent(`${sTier.franchiseName} ${sTier.arcName}`)}&seps=${sTier.eps}` : ""}${coverParam(ctx, arc.franchiseName)}`),
        question: variant(["Your S tier arc and F tier arc — go.", "Which arc placement starts a war?"], cycle) };
    }
    case "court": {
      const trials = [
        ["Monogatari", "Light-novel order or broadcast order?", "monogatari-series", "broadcast-order", 15, 119],
        ["Gundam UC", "0079 TV or the movie trilogy first?", "gundam-uc", "tv-first", 12, 213],
        ["Steins;Gate", "Release order or the chronological 23β split?", "steins-gate", "release-order", 5, 50],
      ];
      const trialPool = trials.filter((t) => entityEligible(ctx, t[2], { reserveChart: false }));
      if (!trialPool.length) return fallbackDistinct();
      const counts = entityCounts(ctx);
      const leastUsed = Math.min(...trialPool.map((t) => counts.get(canonicalEntity(t[2])) ?? 0));
      const freshTrials = trialPool.filter((t) => (counts.get(canonicalEntity(t[2])) ?? 0) === leastUsed);
      const [name, q, slug, camp, entries, eps] = freshTrials[Math.abs(cycle) % freshTrials.length];
      return { ...base, source: "aniwatchorder.cc/court", sourceLine: null, cta: "Court",
        entities: [slug], id: `court:${slug}:${cycle}`,
        hook: variant([`⚖️ Order court: ${name}`, `${name} on trial`, `${name}: court is in session`], cycle),
        title: `${name}: ${q}`,
        summary: `${name} route: ${entries} entries, ${eps} episodes, about ${Math.round(eps * 0.4)} hours either way — order is the only thing on trial.`,
        url: `${SITE}/court`, ...cardImg(`view=court&slug=${slug}&camp=${camp}`),
        question: variant(["Your verdict, judge — and your reasoning?", "What evidence decides this one?"], cycle) };
    }
    case "oshi": {
      if (!characters.length) return null;
      const oshiPool = characters.slice(0, 30).filter((x) =>
        entityEligible(ctx, slugify(x.name)) && entityEligible(ctx, canonicalEntity(x.mediaTitle), { headline: false }));
      const c = pickAvoid(ctx, oshiPool, cycle, (x) => slugify(x.name));
      if (!c) return fallbackDistinct();
      const oshiRank = characters.findIndex((x) => x.id === c.id) + 1;
      return { ...base, id: `oshi:${c.id}`, cta: "Characters",
        entities: [slugify(c.name), canonicalEntity(c.mediaTitle)],
        hook: variant(["💖 Oshi check", "Your favourite vs the world", "Favourites don't lie"], cycle),
        title: `${c.name} — ${num(c.favourites)} favourites on AniList`,
        summary: `From ${c.mediaTitle}. Ranked #${oshiRank} of AniList characters by favourites — where does your oshi sit?`,
        url: `${SITE}/charts/characters`, image: c.image ?? card("view=characters"),
        imageAspect: c.image ? { width: 3, height: 4 } : { width: 16, height: 9 },
        question: oshiRank >= 25 ? variant(["Drop your oshi. We check the receipts.", "Who's criminally low on this chart?"], cycle) : variant(["Drop your oshi. We check the receipts.", "Who deserves a spot above this rank?"], cycle) };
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
      const i = pickAvoid(ctx, pool, cycle + 5, entityKeyForItem); if (!i) return fallbackDistinct(["court", "tier-list", "roulette", "time-cost"]);
      const outlooks = [
        "Visibility: tears. Recommended gear: tissues and a free evening.",
        "Scattered cliffhangers expected. Secure snacks before landfall.",
        "High pressure system of hype. Backlog flooding in low-lying areas.",
        "Clear skies, heavy feels. Outdoor plans cancelled by choice.",
      ];
      return { ...base, id: `forecast:${i.id}:${date.toISOString().slice(0, 10)}`, entities: [entityKeyForItem(i)], cta: "Airing",
        hook: variant(["🌦️ Weekend binge forecast", "Weekend outlook", "Plan your weekend around this"], cycle),
        title: `Weekend outlook: heavy ${short(titleOf(i), 40)}`,
        summary: `${premiseLead(i, cycle)} ${i.averageScore}% on AniList, ${num(i.popularity)} tracking. Episode ${i.nextAiringEpisode.episode ?? "next"} lands ${new Date(i.nextAiringEpisode.airingAt * 1000).toUTCString().slice(0, 16)} UTC. ${outlooks[((cycle % outlooks.length) + outlooks.length) % outlooks.length]}`,
        url: `${SITE}/discover`, ...coverImg(i),
        question: variant(["What's your weekend forecast?", "What's actually on your weekend queue?"], cycle) };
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
      if (!item || !fact) return fallbackDistinct(["time-cost", "filler-shame", "court", "daily-game"]);
      const eps = fact.total - (fact.skippable ?? fact.filler);
      const hours = Math.round(eps * 0.4 * 10) / 10;
      return { ...base, source: "aniwatchorder.cc/panic", sourceLine: null, cta: "Panic",
        entities: [item.franchiseSlug], id: `panic:${item.franchiseSlug}:${item.id}`,
        hook: variant(["🚨 Sequel panic room", "Catch-up clock started", "Panic level: calculating"], cycle),
        title: `${short(item.title, 64)} — can you catch up in time?`,
        summary: `Catch-up math: ${eps} essential episodes, about ${hours} hours filler-skipped (${fact.skippable ?? fact.filler} skippable of ${num(fact.total)} mapped). At 6 eps/day that is ${Math.ceil(eps / 6)} days. Premiere date still TBA — the clock is vague, the backlog is not.`,
        url: `${SITE}/panic`, ...cardImg(`view=panic&slug=${item.franchiseSlug}`),
        question: variant(["What's your catch-up pace here?", "How far behind are you, honestly?"], cycle) };
    }
    case "hot-take": {
      const conan = FILLER_FACTS[0]; const op = FILLER_FACTS[FILLER_FACTS.length - 1];
      const favTop = [...items].sort((a, b) => (b.favourites ?? 0) - (a.favourites ?? 0))[0];
      const gemPool = scored(items, 1000).filter((x) => x.averageScore >= 82 && x.popularity < 40000)
        .sort((a, b) => b.averageScore - a.averageScore || b.popularity - a.popularity);
      const gemCount = gemPool.length;
      const namedGems = gemPool.slice(0, 2)
        .map((g) => `${short(titleOf(g), 24)} ${g.averageScore}%`).join(" and ");
      const takes = [
        ["Filler is not always trash. G-8 clears half of canon.", `One Piece maps ${op.filler} filler episodes through ${num(op.total)}; exactly one block, the 11-episode G-8 arc, earns a watch verdict. The other ${op.skippable} skippable eps save you ${op.hours} hours.`, "view=filler-shame&slug=one-piece"],
        ["A 90% score with no fans means nothing.", favTop ? `${short(titleOf(favTop), 40)} holds ${num(favTop.favourites)} favourites at ${favTop.averageScore}%. Favourites are forever, averages are weather.` : "Favourites are forever, averages are weather.", `year=${year}&view=most-favourited`],
        ["Watching weekly beats binging. Suffering is community.", `Conan fans waited through ${num(conan.total)} episodes, ${conan.pct}% of them filler. Weekly suffering built that fandom; the 7-day wait is the community.`, "view=filler-shame&slug=detective-conan"],
        ["Your backlog is not a personality.", `${gemCount} shows ${scope} score 82%+ with small crowds: ${namedGems || "data thin"}. #1 pulls ${top[0] ? num(top[0].popularity) : "six figures"}. Start one tonight.`, `year=${year}&view=hidden-gems`],
      ];
      const takeEntities = [["one-piece"], [favTop ? entityKeyForItem(favTop) : "favourites"], ["detective-conan"],
        gemPool.slice(0, 2).map(entityKeyForItem)];
      const takePool = takes.map((x, k) => [...x, takeEntities[k], k])
        .filter((x) => fillerCount < FILLER_CAP_21 || ![0, 2].includes(x[4]));
      const pickedTake = pickAvoid(ctx, takePool.filter((x) => x[3].every((e) => entityEligible(ctx, e))), cycle, (x) => x[3][0], (x) => card(x[2]));
      if (!pickedTake) return fallbackDistinct(["court", "daily-game", "time-cost", "tier-list"]);
      const [t, take, img, takeEnts] = pickedTake;
      return { ...base, source: "aniwatchorder.cc", cta: "Receipts", entities: takeEnts, id: `take:${cycle}:${t.slice(0, 24)}`,
        hook: variant(["🌶️ Sunday hot take", "Unpopular opinion, with receipts", "Fight us on this one"], cycle),
        title: t, summary: take,
        url: SITE, ...cardImg(img),
        question: variant(["Where's the flaw in this take?", "What's your counter-receipt?"], cycle) };
    }
    default: return null;
  }
}

/** Public builder: canonical ledger + hard guard. Every route into a
 *  post — scheduled, fallback, chart — passes the same checks:
 *  adjacent headline cooldown, max-2 mentions incl. chart reserve. */
export function buildPost(type, ctx, date = new Date(), cycle = 0) {
  const guardCtx = { ...ctx, _top10Entities: top10EntitySet(ctx) };
  const tried = new Set(guardCtx._guardTried ?? []);
  const post = buildPostInner(type, guardCtx, date, cycle);
  if (!post) return null;
  const entities = new Set(post.entities ?? []);
  const slugParam = post.image?.match(/[?&]slug=([^&]+)/)?.[1];
  if (slugParam && post.type !== "top10") entities.add(decodeURIComponent(slugParam));
  if (post.type === "news" && post.franchiseSlug) entities.add(post.franchiseSlug);
  const mentions = [...new Set([...entities].map(canonicalKey))];
  const headlineEntities = [...new Set((post.headlineEntities ?? mentions).map(canonicalKey))];
  const counts = entityCounts(guardCtx);
  const reserve = top10EntitySet(guardCtx);
  const adjacent = headlineEntities.some((e) => lastHeadlineSet(guardCtx).has(e));
  // Fallback leak (Witch Hat x2): a fallback post may not re-spend a
  // franchise already mentioned this week, even under the max-2 cap.
  // Fallbacks exist to add variety, not to repeat the headline.
  const isFallback = Boolean(post.calendarType || guardCtx._fallbackGuard);
  const fallbackRepeat = isFallback && post.type !== "top10"
    && mentions.some((e) => (counts.get(e) ?? 0) >= 1);
  const overCap = mentions.some((e) => (counts.get(e) ?? 0) + 1
    + (post.type !== "top10" && reserve.has(e) ? 1 : 0) > MAX_FRANCHISE_PER_WEEK);
  if (adjacent || overCap || fallbackRepeat) {
    // Slot rotates to an unused distinct family instead of breaking
    // the cap — fallbacks obey the same ledger as scheduled posts.
    const windowTypes = (guardCtx.recentTypes ?? []).slice(-20);
    const fillerCount = windowTypes.filter((t) => FILLER_FAMILY.includes(t)).length;
    const courtCount = windowTypes.filter((t) => t === "court").length;
    const pool = ["most-favourited", "trending", "start-cold", "archive-era",
      "fav-vs-score", "genre-clash", "best-rated", "niche-genre", "worst-rated", "oshi",
      "character-duel", "studio-wars", "episode-war", "hidden-gem",
      "debate", "tier-list", "daily-game", "roulette", "filler-shame", "time-cost", "court"];
    const capped = (n) => (FILLER_FAMILY.includes(n) && fillerCount >= FILLER_CAP_21)
      || (n === "court" && courtCount >= COURT_CAP_21)
      || (n === "hidden-gem" && windowTypes.includes("hidden-gem"));
    const candidates = pool.filter((n) => n !== post.type && !tried.has(n) && !capped(n));
    const ordered = [...candidates.filter((n) => !windowTypes.includes(n)),
      ...candidates.filter((n) => windowTypes.includes(n))];
    for (const name of ordered) {
      const alt = buildPost(name, { ...guardCtx, _fallbackGuard: true, _guardTried: [...tried, post.type, name] }, date, cycle);
      if (alt) return { ...alt, calendarType: alt.calendarType ?? type };
    }
    return null;
  }
  const out = { ...post, sourceLine: null, entities: mentions, mentions, headlineEntities,
    summary: /^aniwatchorder\./.test(String(post.summary ?? "")) ? post.summary : capitalise(String(post.summary ?? "")) };
  return { ...out, structure: structureFor(out) };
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
  const cutoff = Date.now() - 7 * 86400000;
  const recent = Object.values(publishedContent.posted ?? {})
    .filter((r) => r.at && Date.parse(r.at) >= cutoff)
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at)).slice(-20);
  const recentPosts = recent.map((r) => ({ mentions: r.mentions ?? r.entities ?? [],
    headlineEntities: r.headlineEntities ?? r.entities ?? [], type: r.type, image: r.image }));
  return { ...best, archive, arcs: loadArcFacts(root), recentPosts,
    lastHeadlineEntities: recentPosts[recentPosts.length - 1]?.headlineEntities ?? [],
    recentEntities: recent.flatMap((r) => r.mentions ?? r.entities ?? []),
    recentTypes: recent.map((r) => r.type).filter(Boolean),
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
    const simCtx = { ...ctx, recentTypes: [], recentEntities: [...(ctx.recentEntities ?? [])],
      recentPosts: [...(ctx.recentPosts ?? [])], lastHeadlineEntities: [...(ctx.lastHeadlineEntities ?? [])],
      recentImages: [...(ctx.recentImages ?? [])],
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
          simCtx.recentEntities.push(...(post.mentions ?? post.entities ?? []));
          simCtx.recentPosts.push({ mentions: post.mentions ?? [], headlineEntities: post.headlineEntities ?? [], type: post.type, image: post.image });
          simCtx.lastHeadlineEntities = post.headlineEntities ?? [];
          simCtx.recentTypes.push(post.type);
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
    published.posted[key] = { channels: done, at: new Date().toISOString(), title: post.title, type: post.type, calendarType: post.calendarType ?? type, entities: post.entities ?? [], mentions: post.mentions ?? post.entities ?? [], headlineEntities: post.headlineEntities ?? [], image: post.image ?? null };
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
