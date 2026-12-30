#!/usr/bin/env node
/** Publish top-importance unposted news item to Bluesky/Discord/Telegram/X-pack.
 *  Idempotency: data/published.json {posted:{[id]:{channels:[],at}}}.
 *  Usage: node scripts/publish-news.mjs [--dry-run] [--channels bluesky,discord,telegram,xpack]
 *  Env: BLUESKY_HANDLE, BLUESKY_APP_PASSWORD, DISCORD_POST_WEBHOOK,
 *       RELAY_URL, RELAY_SECRET. Secrets env-only, never hardcoded. */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Varied skeletons: same emoji-caps header + same question every post
// reads as a bot. Variant picked deterministically from the story id.
export const HOOKS = {
  announcement: ["🚨 ANIME NEWS DROP", "Well, this just got announced", "New anime just entered the chat"],
  trailer: ["🎬 NEW TRAILER JUST LANDED", "Trailer's out. Judging it in 90 seconds", "First look just dropped"],
  renewal: ["🔥 IT'S COMING BACK", "It's actually coming back", "Sequel confirmed, backlog panic begins"],
  delay: ["😭 DELAY ALERT", "Delayed. Deep breaths, everyone"],
  record: ["🏆 RECORD BROKEN", "A record just fell"],
  other: ["📰 ANIME NEWS", "From the anime wire"],
};
export const QUESTIONS = {
  announcement: ["First reaction?", "Where does this land on your watchlist?", "What would make this a must-watch for you?"],
  trailer: ["What did the trailer actually sell you on?", "Which shot hooked you, if any?"],
  renewal: ["What must it deliver?", "How are you catching up before it lands?", "What arc are you praying they adapt well?"],
  delay: ["What are you watching while you wait?"],
  record: ["How long does this record survive?"],
  other: ["What's your take?", "What are we missing here?"],
};
const variantOf = (pool, item) => {
  const key = String(item.id ?? item.title ?? "");
  let h = 0; for (const ch of key) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return pool[h % pool.length];
};
export const isSensitive = (item) =>
  /\b(dies|died|death|passes away|passed away|obituary|funeral|hospitali[sz]ed|arrested|suicide)\b/i
    .test(`${item.title ?? ""} ${item.summary ?? ""}`);

// Mirror src/lib/news.ts importanceScore — keep weights in sync.
const CATEGORY_WEIGHT = { announcement: 50, renewal: 48, trailer: 40, record: 38, delay: 30, other: 10 };
const SOURCE_WEIGHT = { "Anime News Network": 10, "Crunchyroll News": 8, "Anime Corner": 6, "MyAnimeList": 4 };
const LOW_SIGNAL_RE = /\b(illustration|collab\w*|licens\w*|music video|opening song|ending song|theme song|visual celebrates|festive visuals?|roundup|rankings?\s*[–—-]|vote for|stage highlights|to stream on|streams? on (hulu|netflix|disney|crunchyroll)|streaming (on|from)|casts?\b|casting|voice cast|supporting cast|additional cast|joins? (the )?cast|cast (revealed|announced|members?)|staff (revealed|announced)|key visual|teaser visual|new visual)\b/i;
export const isLowSignalNews = (item) => LOW_SIGNAL_RE.test(`${item.title ?? ""} ${item.summary ?? ""}`);
export function importanceScore(item, now = new Date()) {
  const published = new Date(item.publishedAt).getTime();
  const ageHours = Number.isFinite(published) ? Math.max(0, (now.getTime() - published) / 3600000) : 0;
  const recency = 20 * Math.exp(-ageHours / 72);
  const franchiseBoost = item.franchiseSlug && (item.category === "renewal" || item.category === "announcement") ? 18 : 0;
  const lowSignal = LOW_SIGNAL_RE.test(`${item.title ?? ""} ${item.summary ?? ""}`) ? 35 : 0;
  return (CATEGORY_WEIGHT[item.category] ?? 10)
    + franchiseBoost
    + (item.image ? 8 : 0)
    + (SOURCE_WEIGHT[item.source] ?? 0)
    + recency
    - lowSignal
    - (isSensitive(item) ? 80 : 0);
}
export const hookFor = (item) => item.hook ?? (isSensitive(item) ? "🕊️ REST IN PEACE" : variantOf(HOOKS[item.category] ?? HOOKS.other, item));
export const questionFor = (item) => item.question ?? (isSensitive(item) ? "Thank you for the stories. 🕊️" : variantOf(QUESTIONS[item.category] ?? QUESTIONS.other, item));
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Shorten at a word boundary — never mid-word ("Has Its Ho…" is slop). */
export function shortenWords(text, max) {
  const clean = String(text ?? "").replace(/\s+/g, " ").trim();
  if ([...clean].length <= max) return clean;
  const cut = [...clean].slice(0, max).join("");
  const at = cut.lastIndexOf(" ");
  // No ellipsis slop: end on a complete phrase, drop dangling
  // conjunctions/prepositions/possessives ("...Prince of the", "today's").
  let out = (at > max * 0.5 ? cut.slice(0, at) : cut).replace(/[\s,;:—-]+$/, "");
  for (let i = 0; i < 4; i++) {
    const next = out.replace(/\s+(of|the|a|an|and|or|to|in|on|for|with|by|at|from|into|its|their|his|her)$/i, "")
      .replace(/\s+\S+'s$/i, "");
    if (next === out) break;
    out = next;
  }
  return out;
}
const graphemeLen = (t) => [...t].length;
/** Three readable orders, varied per post so 21 posts never read as
 *  one bot stamp. News + top-10 keep header-first (attribution/list
 *  readability); own-data formats rotate header/title/question-first. */
export const ORDERS = {
  "header-title-evidence-question": ["hook", "title", "summary", "link", "question"],
  "title-evidence-question": ["title", "summary", "link", "question"],
  "question-title-evidence": ["question", "title", "summary", "link"],
};
export function structureFor(item) {
  if (item?.attribution !== false || item?.type === "news" || item?.type === "top10" || String(item?.title ?? "").includes("\n")) {
    return "header-title-evidence-question";
  }
  const key = `${item?.type ?? ""}:${item?.title ?? ""}`;
  let h = 0; for (const ch of key) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return Object.keys(ORDERS)[h % 3];
}
/** Hook + title + summary(numbers/take) + question within limit.
 *  Overflow order: drop the via-line first, then shorten summary at a
 *  word boundary, then title. Summary must never silently vanish. */
export function fitPost(item, limit, { via = true } = {}) {
  const hook = hookFor(item); const question = questionFor(item);
  // Attribution is mandatory for external news, clutter for own-data
  // posts (attribution:false). News source+link never drops for length.
  const showVia = via && item.attribution !== false;
  const viaLine = showVia ? `via ${item.source}: ${item.url}` : null;
  // CTA destination in copy where the channel allows links (Bluesky
  // here; X main stays link-free, link rides the self-reply).
  // Source line rides the CTA line once, small — not its own paragraph.
  const furniture = (() => {
    let h = 0; for (const ch of String(item.title ?? "")) h = (h * 31 + ch.codePointAt(0)) >>> 0;
    const forms = [
      `${item.cta ? `${item.cta} · ` : ""}${item.sourceLine ? `${item.sourceLine} · ` : ""}${item.url}`,
      `${item.cta ?? "More"}${item.sourceLine ? ` · ${item.sourceLine}` : ""}: ${item.url}`,
      `${item.sourceLine ? `${item.sourceLine} · ` : ""}${item.url}`,
      `${item.sourceLine ? `${item.sourceLine} data — ` : ""}${item.url}`,
    ];
    return forms[h % forms.length];
  })();
  const ctaLine = via && item.attribution === false && item.url && item.linkInCopy !== false
    ? furniture : null;
  const linkLine = viaLine ?? ctaLine;
  const order = ORDERS[structureFor(item)];
  const build = (title, summary, withLink) => {
    const blocks = { hook, title, summary, question,
      link: withLink ? linkLine : (item.sourceLine ?? null) };
    const parts = order.map((k) => blocks[k]).filter(Boolean);
    // Multiline list titles (top 10) use single newlines so all ten
    // full titles fit the character budget without abbreviation.
    return parts.join(title.includes("\n") ? "\n" : "\n\n");
  };
  // Sentence-aware summary shrink: never end mid-thought ("Meanwhile").
  const shrinkSummary = (textIn, max) => {
    if (graphemeLen(textIn) <= max) return textIn;
    const cut = [...textIn].slice(0, max).join("");
    const at = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
    if (at > max * 0.45) return cut.slice(0, at + 1);
    return shortenWords(textIn, max);
  };
  let title = item.title;
  let summary = (item.summary ?? "").replace(via ? /$^/ : /\s*·\s*(?:https?:\/\/)?aniwatchorder\.cc\/\S+/g, "");
  let text = build(title, summary, true);
  if (graphemeLen(text) <= limit) return text;
  if (!showVia) {
    // Multiline titles (top-10 rows) must never be word-shrunk into a
    // collapsed blob: summary absorbs all overflow, then drops.
    if (title.includes("\n")) {
      const fixedMl = graphemeLen(build(title, "", true)) + 1;
      const room = limit - fixedMl;
      // Never leave a decapitated evidence fragment ("Biggest crowd").
      summary = room >= 40 ? shrinkSummary(summary, room) : "";
      text = build(title, summary, true);
      if (graphemeLen(text) <= limit) return text;
      return build(title, "", true);
    }
    // Own-data: CTA + source line are fixed costs, summary/title shrink.
    const fixed = graphemeLen(build(title, "", true)) + 2;
    summary = shrinkSummary(summary, Math.max(40, limit - fixed));
    text = build(title, summary, true);
    if (graphemeLen(text) <= limit) return text;
    const fixed2 = graphemeLen(build("", summary, true)) + 2;
    title = shortenWords(title, Math.max(30, limit - fixed2));
    return build(title, summary, true);
  }
  // News: cap headline first so summary keeps substance; via stays.
  title = shortenWords(title, 52);
  text = build(title, summary, true);
  if (graphemeLen(text) <= limit) return text;
  let fixed = graphemeLen(build(title, "", true)) + 2;
  summary = shrinkSummary(summary, Math.max(24, limit - fixed));
  text = build(title, summary, true);
  if (graphemeLen(text) <= limit) return text;
  fixed = graphemeLen(build("", summary, true)) + 2;
  title = shortenWords(title, Math.max(24, limit - fixed));
  text = build(title, summary, true);
  if (graphemeLen(text) <= limit) return text;
  fixed = graphemeLen(build(title, "", true)) + 2;
  summary = shrinkSummary(summary, Math.max(16, limit - fixed));
  return build(title, summary, true);
}

export function formatTelegram(item) {
  const credit = item.attribution === false ? `${item.cta ?? "More"}: ${item.url}` : `via ${esc(item.source)}: ${item.url}`;
  const src = item.sourceLine ? `\n\n${esc(item.sourceLine)}` : "";
  return `${hookFor(item)}\n\n<b>${esc(item.title)}</b>\n\n${esc(item.summary)}${src}\n\n${credit}\n\n<b>${questionFor(item)}</b>`;
}
export function formatBluesky(item) { return fitPost(item, 300); }
export function formatDiscord(item) {
  return { embeds: [{
    title: `${hookFor(item)}: ${item.title}`.slice(0, 256),
    description: `${item.summary}${item.sourceLine ? `\n\n${item.sourceLine}` : ""}\n\n${questionFor(item)}`,
    url: item.url, color: 0xf5a623,
    footer: { text: item.attribution === false ? "aniwatchorder.cc" : `via ${item.source} · aniwatchorder.cc` },
    timestamp: item.publishedAt,
    ...(item.image ? { image: { url: item.image } } : {}),
  }] };
}
export function formatXPack(item) {
  const main = fitPost(item, 280, { via: false });
  return [
    `🧵 X PACK — post 1/2 (main, no link):\n\n${main}`,
    `X PACK — post 2/2 (self-reply link):\n\n${item.attribution === false ? `More: ${item.url}` : `Source (${item.source}): ${item.url}`}${item.image ? `\nAttach image: ${item.image}` : ""}`,
  ];
}
export function pickUnposted(items, published, now = new Date()) {
  // Freshness preference: a story under 72h old beats a stale one of
  // similar importance — posting 5-day-old "news" reads as a bot.
  const freshBonus = (i) => {
    const ageH = (now.getTime() - new Date(i.publishedAt).getTime()) / 3600000;
    return Number.isFinite(ageH) && ageH <= 72 ? 12 : 0;
  };
  return items
    .filter((i) => !published.posted?.[i.id])
    .sort((a, b) => (importanceScore(b, now) + freshBonus(b)) - (importanceScore(a, now) + freshBonus(a))
      || String(b.publishedAt ?? "").localeCompare(String(a.publishedAt ?? "")))[0] ?? null;
}

async function postBluesky(item) {
  const { BLUESKY_HANDLE, BLUESKY_APP_PASSWORD } = process.env;
  if (!BLUESKY_HANDLE || !BLUESKY_APP_PASSWORD) throw new Error("BLUESKY env missing");
  const api = "https://bsky.social/xrpc";
  const session = await (await fetch(`${api}/com.atproto.server.createSession`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identifier: BLUESKY_HANDLE, password: BLUESKY_APP_PASSWORD }),
  })).json();
  if (!session.accessJwt) throw new Error(`Bluesky login failed ${JSON.stringify(session).slice(0, 200)}`);
  const text = formatBluesky(item);
  const enc = new TextEncoder(); const facets = [];
  for (const m of text.matchAll(/https?:\/\/[^\s]+/g)) {
    const start = enc.encode(text.slice(0, m.index)).length;
    facets.push({ index: { byteStart: start, byteEnd: start + enc.encode(m[0]).length },
      features: [{ $type: "app.bsky.richtext.facet#link", uri: m[0] }] });
  }
  let embed = { $type: "app.bsky.embed.external", external: { uri: item.url, title: item.title.slice(0, 200), description: item.summary.slice(0, 200) } };
  if (item.image) {
    try {
      const imgRes = await fetch(item.image, { signal: AbortSignal.timeout(15000) });
      const bytes = Buffer.from(await imgRes.arrayBuffer());
      const type = imgRes.headers.get("content-type") || "image/jpeg";
      if (imgRes.ok && bytes.length > 0 && bytes.length < 2_000_000 && type.startsWith("image/")) {
        const up = await (await fetch(`${api}/com.atproto.repo.uploadBlob`, {
          method: "POST", headers: { Authorization: `Bearer ${session.accessJwt}`, "Content-Type": type }, body: bytes,
        })).json();
        if (up.blob) embed = { $type: "app.bsky.embed.images",
          images: [{ image: up.blob, alt: item.title.slice(0, 300),
          aspectRatio: item.imageAspect ?? { width: 16, height: 9 } }] };
      }
    } catch { /* external embed fallback stays */ }
  }
  const rec = await (await fetch(`${api}/com.atproto.repo.createRecord`, {
    method: "POST", headers: { Authorization: `Bearer ${session.accessJwt}`, "Content-Type": "application/json" },
    body: JSON.stringify({ repo: session.did, collection: "app.bsky.feed.post",
      record: { $type: "app.bsky.feed.post", text, facets,
        embed,
        createdAt: new Date().toISOString() } }),
  })).json();
  if (!rec.uri) throw new Error(`Bluesky post failed ${JSON.stringify(rec).slice(0, 200)}`);
  return rec.uri;
}
async function postDiscord(item) {
  const webhook = process.env.DISCORD_POST_WEBHOOK;
  if (!webhook) throw new Error("DISCORD_POST_WEBHOOK missing");
  const res = await fetch(webhook, { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(formatDiscord(item)), signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`Discord HTTP ${res.status}`);
  return `HTTP ${res.status}`;
}
async function relayPhoto(item, chatId) {
  const { RELAY_URL, RELAY_SECRET } = process.env;
  if (!RELAY_URL || !RELAY_SECRET) throw new Error("RELAY_URL/RELAY_SECRET missing");
  const imgRes = await fetch(item.image, { signal: AbortSignal.timeout(15000) });
  if (!imgRes.ok) throw new Error(`image fetch HTTP ${imgRes.status}`);
  const bytes = Buffer.from(await imgRes.arrayBuffer());
  if (bytes.length >= 10_000_000) throw new Error("image too large for Telegram photo");
  const res = await fetch(`${RELAY_URL.replace(/\/$/, "")}/send-photo`, {
    method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${RELAY_SECRET}` },
    body: JSON.stringify({ filename: "news.jpg", caption: formatTelegram(item).slice(0, 1024),
      content_b64: bytes.toString("base64"), chat_id: chatId }), signal: AbortSignal.timeout(30000) });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.ok) throw new Error(`Relay photo HTTP ${res.status} ${JSON.stringify(body).slice(0, 200)}`);
  return `photo message_id ${body.result?.message_id}`;
}
async function relayNotify(text, chatId) {
  const { RELAY_URL, RELAY_SECRET } = process.env;
  if (!RELAY_URL || !RELAY_SECRET) throw new Error("RELAY_URL/RELAY_SECRET missing");
  const res = await fetch(`${RELAY_URL.replace(/\/$/, "")}/notify`, {
    method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${RELAY_SECRET}` },
    body: JSON.stringify(chatId ? { text, chat_id: chatId } : { text }), signal: AbortSignal.timeout(15000) });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.ok) throw new Error(`Relay HTTP ${res.status} ${JSON.stringify(body).slice(0, 200)}`);
  return `message_id ${body.result?.message_id}`;
}

/** Generic multi-channel send for any item {title,summary,url,image,hook,question,source}.
 *  Reused by publish-content.mjs rotation. Returns channels that succeeded. */
export async function publishItem(item, channels) {
  const done = [];
  const runners = {
    bluesky: () => postBluesky(item),
    discord: () => postDiscord(item),
    telegram: () => item.image ? relayPhoto(item, "@WatchOrderHQ") : relayNotify(formatTelegram(item), "@WatchOrderHQ"),
    xpack: async () => { const [a, b] = formatXPack(item); await relayNotify(a); return relayNotify(b); },
  };
  for (const ch of channels) {
    if (!runners[ch]) { console.error(`Unknown channel ${ch}`); continue; }
    try { console.log(`${ch}: ${await runners[ch]()}`); done.push(ch); }
    catch (e) { console.error(`${ch}: FAILED ${e.message}`); }
  }
  return done;
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes("--help") || args.includes("-h")) {
    console.log("Usage: node scripts/publish-news.mjs [--dry-run] [--channels=bluesky,discord,telegram,xpack]");
    return;
  }
  const unknown = args.filter((a) => a.startsWith("--") && a !== "--dry-run" && !a.startsWith("--channels"));
  if (unknown.length) { console.error(`Unknown arg(s): ${unknown.join(", ")} — refusing to publish.`); process.exit(2); }
  const dry = args.includes("--dry-run");
  const chArg = args.find((a) => a.startsWith("--channels="))?.split("=")[1]
    ?? (args.includes("--channels") ? args[args.indexOf("--channels") + 1] : "bluesky,discord,telegram,xpack");
  const channels = chArg.split(",").map((c) => c.trim()).filter(Boolean);
  const newsPath = path.join(process.cwd(), "data", "news.json");
  const pubPath = path.join(process.cwd(), "data", "published.json");
  const news = JSON.parse(readFileSync(newsPath, "utf8"));
  const published = existsSync(pubPath) ? JSON.parse(readFileSync(pubPath, "utf8")) : { posted: {} };
  const item = pickUnposted(news.items ?? [], published);
  if (!item) { console.log("No unposted news items."); return; }
  const score = importanceScore(item);
  console.log(`Pick: [${item.category}] ${item.title} (${item.source}) score=${score.toFixed(1)}`);
  if (dry) {
    console.log(JSON.stringify({ channels, score: Number(score.toFixed(1)), image: item.image ?? null, franchiseSlug: item.franchiseSlug ?? null,
      bluesky: formatBluesky(item), discord: formatDiscord(item),
      telegram: item.image ? { route: "/send-photo", caption: formatTelegram(item) } : { route: "/notify", text: formatTelegram(item) },
      xpack: formatXPack(item) }, null, 1));
    return;
  }
  const done = await publishItem(item, channels);
  if (done.length) {
    published.posted[item.id] = { channels: done, at: new Date().toISOString(), title: item.title };
    writeFileSync(pubPath, JSON.stringify(published, null, 1));
    console.log(`published.json updated: ${done.join(",")}`);
  }
  if (done.length < channels.length) process.exit(1);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(e.message); process.exit(1); });
}
