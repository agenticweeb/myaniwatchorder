import { test } from "node:test";
import assert from "node:assert/strict";
import { parseRss, dedupeNews, categorize, stripHtml } from "../scripts/fetch-news.mjs";
import { formatBluesky, formatTelegram, formatXPack, pickUnposted, isSensitive, importanceScore } from "../scripts/publish-news.mjs";
import { groupByDay } from "../src/lib/news.ts";
import { readFileSync } from "node:fs";
const aiSource = readFileSync(new URL("../src/lib/ai-providers.ts", import.meta.url), "utf8");
import { ProviderCircuitBreaker } from "../src/lib/ai-circuit.ts";

const rss = (title, link, desc = "Summary &amp; more") => `<rss><channel><item>
<title><![CDATA[${title}]]></title><link>${link}</link>
<description>${desc}</description><pubDate>Sat, 26 Dec 2026 10:00:00 GMT</pubDate>
</item></channel></rss>`;

test("rss parser extracts, strips html, caps summary", () => {
  const [item] = parseRss(rss("Frieren Season 2 Trailer Revealed", "https://example.com/a", `<p>${"x".repeat(300)}</p>`), "ANN");
  assert.equal(item.title, "Frieren Season 2 Trailer Revealed");
  assert.equal(item.category, "trailer");
  assert.ok(item.summary.length <= 200);
  assert.equal(stripHtml("<cite>Panorama</cite> &amp; Hell"), "Panorama & Hell");
});

test("dedupe cross-source keeps earlier priority source", () => {
  const a = parseRss(rss("One Piece Anime Announces New Season for 2027", "https://ann.example/1"), "Anime News Network");
  const b = parseRss(rss("One Piece Anime New Season Announced for 2027", "https://cr.example/2"), "Crunchyroll News");
  const c = parseRss(rss("Totally Different Story About Gundam", "https://cr.example/3"), "Crunchyroll News");
  const kept = dedupeNews([...a, ...b, ...c]);
  assert.equal(kept.length, 2);
  assert.ok(kept.some((k) => k.source === "Anime News Network"));
});

test("category keywords", () => {
  assert.equal(categorize("Show Delayed to April"), "delay");
  assert.equal(categorize("Manga Gets Anime Adaptation Announced"), "announcement");
  assert.equal(categorize("Film Breaks Box Office Record"), "record");
  assert.equal(categorize("Random Interview"), "other");
});

test("publish formats respect limits + sensitive tone", () => {
  const item = { id: "1", title: "Creator Dies at 80", summary: "s", url: "https://example.com/x", source: "ANN", category: "other", publishedAt: "2026-12-26T00:00:00Z" };
  assert.ok(isSensitive(item));
  assert.match(formatTelegram(item), /REST IN PEACE/);
  assert.ok([...formatBluesky({ ...item, title: "y".repeat(400) })].length <= 300);
  const [main, reply] = formatXPack(item);
  assert.ok(!main.includes("https://"), "x main post link-free");
  assert.match(reply, /example\.com/);
});

test("idempotency pick skips posted", () => {
  const items = [{ id: "a" }, { id: "b" }];
  assert.equal(pickUnposted(items, { posted: { a: {} } }).id, "b");
  assert.equal(pickUnposted(items, { posted: { a: {}, b: {} } }), null);
});

test("pick = top importance unposted, not newest", () => {
  const now = new Date("2026-12-27T12:00:00Z");
  const base = { summary: "s", url: "https://example.com", image: null, franchiseSlug: null };
  const newestFiller = { ...base, id: "new", title: "Show Shares Festive Illustration", category: "other",
    source: "MyAnimeList", publishedAt: "2026-12-27T11:59:00Z" };
  const bigRenewal = { ...base, id: "big", title: "Frieren Season 3 Announced", category: "renewal",
    source: "Anime News Network", franchiseSlug: "frieren", image: "https://example.com/i.jpg",
    publishedAt: "2026-12-26T12:00:00Z" };
  const sensitive = { ...base, id: "rip", title: "Creator Dies at 80", category: "announcement",
    source: "Anime News Network", franchiseSlug: "frieren", image: "https://example.com/i.jpg",
    publishedAt: "2026-12-27T11:58:00Z" };
  assert.ok(importanceScore(bigRenewal, now) > importanceScore(newestFiller, now));
  assert.ok(importanceScore(sensitive, now) < importanceScore(bigRenewal, now), "sensitive sinks below big story");
  assert.equal(Math.round(importanceScore({ ...sensitive, title: "Creator Honored" }, now)
    - importanceScore(sensitive, now)), 80, "sensitive penalty = 80");
  assert.equal(pickUnposted([newestFiller, sensitive, bigRenewal], { posted: {} }, now).id, "big");
  assert.equal(pickUnposted([newestFiller, bigRenewal], { posted: { big: {} } }, now).id, "new");
});

test("news grouping by day desc", () => {
  const g = groupByDay([
    { publishedAt: "2026-12-25T10:00:00Z" }, { publishedAt: "2026-12-26T10:00:00Z" },
    { publishedAt: "2026-12-26T12:00:00Z" },
  ]);
  assert.deepEqual(g.map((x) => [x.day, x.items.length]), [["2026-12-26", 2], ["2026-12-25", 1]]);
});

test("provider chain order + config (source-level; module imports AI SDK + aliases)", () => {
  assert.match(aiSource, /AI_CHAIN_ORDER = \["cerebras", "groq", "google", "mistral", "cloudflare", "openrouter"\]/);
  for (const env of ["CEREBRAS_API_KEY", "GROQ_API_KEY", "MISTRAL_API_KEY", "CLOUDFLARE_AI_TOKEN", "CLOUDFLARE_ACCOUNT_ID", "OPENROUTER_API_KEY"])
    assert.ok(aiSource.includes(env), env);
  for (const host of ["api.cerebras.ai", "api.mistral.ai", "api.cloudflare.com"])
    assert.ok(aiSource.includes(host), host);
  assert.ok(!/sk-[A-Za-z0-9]{20,}/.test(aiSource), "no hardcoded keys");
});

test("circuit: 429 cooldown not permanent, 401 permanent", () => {
  const cb = new ProviderCircuitBreaker();
  const now = 1_000_000;
  assert.equal(cb.recordFailure("cerebras", "429 rate limit retry-after: 120", now), false);
  assert.equal(cb.isDisabled("cerebras", now + 60_000), true);
  assert.equal(cb.isDisabled("cerebras", now + 121_000), false);
  assert.equal(cb.recordFailure("groq", "401 invalid api key", now), true);
  assert.equal(cb.isDisabled("groq", now + 999_999_999), true);
});
