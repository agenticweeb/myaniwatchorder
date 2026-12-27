#!/usr/bin/env node
/** Publish top-importance unposted news item to Bluesky/Discord/Telegram/X-pack.
 *  Idempotency: data/published.json {posted:{[id]:{channels:[],at}}}.
 *  Usage: node scripts/publish-news.mjs [--dry-run] [--channels bluesky,discord,telegram,xpack]
 *  Env: BLUESKY_HANDLE, BLUESKY_APP_PASSWORD, DISCORD_POST_WEBHOOK,
 *       RELAY_URL, RELAY_SECRET. Secrets env-only, never hardcoded. */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const HOOKS = {
  announcement: "🚨 ANIME NEWS DROP",
  trailer: "🎬 NEW TRAILER JUST LANDED",
  renewal: "🔥 IT'S COMING BACK",
  delay: "😭 DELAY ALERT",
  record: "🏆 RECORD BROKEN",
  other: "📰 ANIME NEWS",
};
export const QUESTIONS = {
  announcement: "W or L announcement? 👇",
  trailer: "Trailer selling you or nah? 👇",
  renewal: "Hyped or should they have let it rest? 👇",
  delay: "Worth the wait or momentum killed? 👇",
  record: "Deserved or overrated? 👇",
  other: "Thoughts? 👇",
};
export const isSensitive = (item) =>
  /\b(dies|died|death|passes away|passed away|obituary|funeral|hospitali[sz]ed|arrested|suicide)\b/i
    .test(`${item.title ?? ""} ${item.summary ?? ""}`);

// Mirror src/lib/news.ts importanceScore — keep weights in sync.
const CATEGORY_WEIGHT = { announcement: 50, renewal: 48, trailer: 40, record: 38, delay: 30, other: 10 };
const SOURCE_WEIGHT = { "Anime News Network": 10, "Crunchyroll News": 8, "Anime Corner": 6, "MyAnimeList": 4 };
const LOW_SIGNAL_RE = /\b(illustration|collab\w*|licens\w*|music video|opening song|ending song|theme song|visual celebrates|festive visuals?|roundup|rankings?\s*[–—-]|vote for|stage highlights|to stream on|streams? on (hulu|netflix|disney|crunchyroll)|streaming (on|from))\b/i;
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
export const hookFor = (item) => isSensitive(item) ? "🕊️ REST IN PEACE" : (HOOKS[item.category] ?? HOOKS.other);
export const questionFor = (item) => isSensitive(item) ? "Thank you for the stories. 🕊️" : (QUESTIONS[item.category] ?? QUESTIONS.other);
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function formatTelegram(item) {
  return `${hookFor(item)}\n\n<b>${esc(item.title)}</b>\n\n${esc(item.summary)}\n\nvia ${esc(item.source)}: ${item.url}\n\n<b>${questionFor(item)}</b>`;
}
export function formatBluesky(item) {
  const base = `${hookFor(item)}\n\n${item.title}\n\nvia ${item.source}: ${item.url}\n\n${questionFor(item)}`;
  return [...base].length <= 300 ? base : `${[...base].slice(0, 297).join("")}...`;
}
export function formatDiscord(item) {
  return { embeds: [{
    title: `${hookFor(item)}: ${item.title}`.slice(0, 256),
    description: `${item.summary}\n\n${questionFor(item)}`,
    url: item.url, color: 0xf5a623,
    footer: { text: `via ${item.source} · aniwatchorder.cc/news` },
    timestamp: item.publishedAt,
    ...(item.image ? { image: { url: item.image } } : {}),
  }] };
}
export function formatXPack(item) {
  const main = `${hookFor(item)}\n\n${item.title}\n\n${questionFor(item)}`;
  return [
    `🧵 X PACK — post 1/2 (main, no link):\n\n${[...main].length <= 280 ? main : [...main].slice(0, 277).join("") + "..."}`,
    `X PACK — post 2/2 (self-reply link):\n\nSource (${item.source}): ${item.url}\nMore anime news + watch orders: https://aniwatchorder.cc/news${item.image ? `\nAttach image: ${item.image}` : ""}`,
  ];
}
export function pickUnposted(items, published, now = new Date()) {
  return items
    .filter((i) => !published.posted?.[i.id])
    .sort((a, b) => importanceScore(b, now) - importanceScore(a, now)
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
          images: [{ image: up.blob, alt: item.title.slice(0, 300), aspectRatio: { width: 16, height: 9 } }] };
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

async function main() {
  const args = process.argv.slice(2);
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
  if (done.length) {
    published.posted[item.id] = { channels: done, at: new Date().toISOString(), title: item.title };
    writeFileSync(pubPath, JSON.stringify(published, null, 1));
    console.log(`published.json updated: ${done.join(",")}`);
  }
  if (done.length < channels.length) process.exit(1);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) main();
