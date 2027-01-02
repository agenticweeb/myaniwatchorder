import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { buildRedditMarkdown, tierLabel } from "../src/lib/share/reddit-markdown.ts";
import { parseOgParams, ogCacheKey, boundedCount } from "../src/lib/og-params.ts";
import { retryDelayMs, parseRetryAfterMs } from "../src/lib/anilist-retry.ts";
import { decideColdFailure } from "../src/lib/cold-failure.ts";

// --- Reddit markdown export ---

test("markdown: full list, no silent 25-row cap", () => {
  const entries = Array.from({ length: 40 }, (_, i) => ({
    title: `Entry ${i + 1}`,
    format: "TV",
    episodeCount: 12,
    tier: "essential",
  }));
  const md = buildRedditMarkdown(entries, {
    franchise: "Fate Series",
    pathName: "Recommended",
    url: "https://aniwatchorder.cc/watch-order/fate-series",
  });
  assert.match(md, /\| 40 \| Entry 40 \|/);
  assert.doesNotMatch(md, /more entries in the full guide/);
  assert.match(md, /\[MyAniWatchOrder\]\(https:\/\/aniwatchorder\.cc\/watch-order\/fate-series\)/);
  assert.match(md, /no video streams/);
});

test("markdown: explicit +N more when shortened for comment length", () => {
  const entries = Array.from({ length: 40 }, (_, i) => ({
    title: `Entry ${i + 1} with a fairly long title to use space`,
    format: "TV",
    episodeCount: 12,
    tier: "optional",
    note: "A note that goes beyond setup and should be spoiler-wrapped for Reddit.",
  }));
  const md = buildRedditMarkdown(
    entries,
    { franchise: "Fate Series", url: "https://aniwatchorder.cc/watch-order/fate-series" },
    // small budget forces truncation
  );
  const short = buildRedditMarkdown(entries, {
    franchise: "Fate Series",
    url: "https://aniwatchorder.cc/watch-order/fate-series",
    maxChars: 1200,
  });
  assert.ok(md.length > short.length);
  assert.match(short, /\+\d+ more entries in the full guide/);
});

test("markdown: spoiler syntax, tier labels, debate line, pipe escaping", () => {
  const md = buildRedditMarkdown(
    [{ title: "Fate/Zero | Season 1", format: "TV", episodeCount: 13, tier: "skip", note: "Reveals the ending." }],
    { franchise: "Fate Series", url: "https://aniwatchorder.cc/watch-order/fate-series" },
  );
  assert.ok(md.includes("[Fate Series] >!Reveals the ending.!<"));
  assert.match(md, /\| Skip \|/);
  assert.match(md, /Fate\/Zero \/ Season 1/);
  assert.match(md, /Route note: Fate\/Zero is a prequel/);
  assert.equal(tierLabel("essential"), "Essential");
  assert.equal(tierLabel(undefined), "—");
});

// --- /api/og param validation ---

test("og params: numeric stats must be bounded numbers", () => {
  const bad = parseOgParams(new URLSearchParams("franchise=Fate&entries=hello&hours=-5&tier=Essential"));
  assert.equal(bad.entries, "—");
  assert.equal(bad.hours, "—");
  const good = parseOgParams(new URLSearchParams("franchise=Fate&entries=32&hours=136"));
  assert.equal(good.entries, "32");
  assert.equal(good.hours, "136h");
  assert.equal(boundedCount("100000", 999), null);
  assert.equal(boundedCount("0", 999), null);
  assert.equal(boundedCount("12.5", 999), null);
});

test("og params: text capped, cover allowlisted, cache key collision-free", () => {
  const long = parseOgParams(new URLSearchParams(`franchise=${"A".repeat(200)}&cover=https://evil.example/x.png`));
  assert.equal(long.franchise.length, 80);
  assert.equal(long.cover, null);
  const a = parseOgParams(new URLSearchParams("franchise=Fate&entries=32&cover=https://s4.anilist.co/a.png"));
  const b = parseOgParams(new URLSearchParams("franchise=Fate&entries=32&cover=https://s4.anilist.co/b.png"));
  assert.notEqual(ogCacheKey(a), ogCacheKey(b));
  assert.equal(ogCacheKey(a), ogCacheKey({ ...a }));
});

// --- AniList 429 retry logic ---

test("retry: 429 honors Retry-After, caps it, backs off otherwise", () => {
  assert.equal(parseRetryAfterMs("2"), 2000);
  assert.equal(parseRetryAfterMs("999"), 15000);
  assert.equal(parseRetryAfterMs(null), null);
  const honored = retryDelayMs({ status: 429, attempt: 0, retries: 3, retryAfterHeader: "3" });
  assert.equal(honored.delayMs, 3000);
  const backoff = retryDelayMs({ status: 429, attempt: 1, retries: 3, random: () => 0 });
  assert.equal(backoff.delayMs, 800 + 1200); // attempt 1: 800 + 2^1*600
  // No global cooldown: a second independent request gets the same decision.
  const again = retryDelayMs({ status: 429, attempt: 0, retries: 3, random: () => 0 });
  assert.equal(again.delayMs, 1400); // attempt 0: 800 + 2^0*600
});

test("retry: 5xx retries, other 4xx and exhausted attempts give up", () => {
  assert.equal(retryDelayMs({ status: 503, attempt: 0, retries: 3 }).delayMs, 400);
  assert.equal(retryDelayMs({ status: 403, attempt: 0, retries: 3 }).delayMs, null);
  assert.equal(retryDelayMs({ status: 429, attempt: 3, retries: 3 }).delayMs, null);
});

// --- Cold-failure semantics ---

test("cold failure: curated fallback renders, otherwise throw (never thin 200)", () => {
  assert.equal(decideColdFailure({ hasCuratedFallback: true }), "curated-fallback");
  assert.equal(decideColdFailure({ hasCuratedFallback: false }), "throw");
  const page = readFileSync("src/app/watch-order/[slug]/page.tsx", "utf8");
  assert.doesNotMatch(page, /currently calculating the optimal path/);
  assert.match(page, /decideColdFailure/);
});

// --- Homepage raw HTML (requires `npm run build` first; CI builds before test) ---

test("homepage initial HTML has H1, clarity line, and guide links", () => {
  const path = ".next/server/app/index.html";
  assert.ok(existsSync(path), `${path} missing — run npm run build before npm test`);
  const html = readFileSync(path, "utf8");
  assert.match(html, /Skip the/); assert.match(html, />filler<\/span>/); assert.match(html, /Get the watch order and what to skip\./); assert.match(html, /placeholder="Search an anime…"/);
  assert.match(html, /no video streams/);
  assert.match(html, /href="\/watch-order\/fate-series"/);
  assert.match(html, /href="\/watch-order\/one-piece"/);
  assert.doesNotMatch(html, /10,000\+ titles/);
});
