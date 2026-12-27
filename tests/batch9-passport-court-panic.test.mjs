import test from "node:test";
import assert from "node:assert/strict";
import { buildPassport, passportCardPath, passportSharePath, clampCardInt, clampCardHours } from "../src/lib/passport.ts";
import { allTrials, buildTrial, parseVerdicts, verdictLabel, courtCardPath, courtSharePath } from "../src/lib/court.ts";
import { ORDER_DEBATES } from "../src/lib/seo/order-debates.ts";
import { panicTiers, panicLevel, buildPanicEntries, panicCardPath, panicSharePath, parsePanicLevel, panicLevelLabel } from "../src/lib/panic.ts";
import { truncateWords } from "../src/lib/card-text.ts";
import { matchFranchise } from "../scripts/fetch-news.mjs";
import { buildRss, escapeXml } from "../src/lib/rss.ts";
import { newsForFranchise, franchisesWithNews } from "../src/lib/franchise-news.ts";
import { auditGuides, guideEnrichment, ENRICHED_SLUGS } from "../src/lib/seo/guide-enrichment.ts";

test("passport stamps from progress+watchlist, dedupe, hours, filler refusable, rare", () => {
  const p = buildPassport(
    [
      { franchiseId: "fr_1", title: "Naruto", totalWatched: 220, totalEpisodes: 220 },
      { franchiseId: "fr_2", title: "Fate Series", totalWatched: 12, totalEpisodes: 25 },
      { franchiseId: "fr_3", title: "Empty", totalWatched: 0, totalEpisodes: 0 },
    ],
    [
      { slug: "naruto", title: "Naruto", status: "completed" },
      { slug: "bleach", title: "Bleach", status: "plan_to_watch" },
      { slug: "gone", title: "Gone", status: "watching", deleted: true },
    ],
    [{ franchiseName: "Naruto", fillerEps: 90, fillerPct: 40.9, hoursSaved: 36, verified: true }],
  );
  assert.equal(p.stamps.length, 3);
  assert.equal(p.completed, 1);
  assert.equal(p.episodesWatched, 232);
  assert.equal(p.hoursTraveled, 92.8);
  assert.equal(p.fillerRefusableEps, 90);
  assert.equal(p.fillerRefusableHours, 36);
  assert.equal(p.stamps[0].kind, "completed");
  assert.equal(p.stamps.at(-1).kind, "visa-pending");
  assert.ok(p.rare.find((r) => r.id === "century").earned);
  assert.ok(p.rare.find((r) => r.id === "filler-dodger").earned);
  assert.ok(!p.rare.find((r) => r.id === "marathon").earned);
  assert.match(passportCardPath(p), /view=passport&stamps=3&completed=1&hours=92\.8/);
  const empty = buildPassport([], []);
  assert.equal(empty.stamps.length, 0);
  assert.equal(empty.fillerRefusableHours, null);
  assert.equal(clampCardInt("99999", 500), 500);
  assert.equal(clampCardInt("-3", 500), 0);
  assert.equal(clampCardInt("x", 500), 0);
  assert.equal(clampCardHours("92.8"), 92.8);
  assert.equal(clampCardHours("92.84"), 92.8);
  assert.equal(clampCardHours("-1"), 0);
  assert.equal(passportSharePath(p), "/passport?stamps=3&completed=1&hours=92.8&rare=3");
});

test("court trials: 4 franchises, prosecution/defense from debate data, no spoilerNote, verdict parse", () => {
  const trials = allTrials();
  assert.deepEqual(trials.map((t) => t.slug), ["fate-series", "monogatari-series", "gundam-uc", "steins-gate"]);
  for (const t of trials) {
    assert.ok(t.defense.order.length >= 3 && t.prosecution.length >= 1);
    assert.ok(t.evidence.length >= 3);
    assert.ok(!JSON.stringify(t).includes("spoilerNote"));
    assert.match(t.prosecution[0].charge, /trades this away/);
  }
  const fate = buildTrial(ORDER_DEBATES[0]);
  assert.equal(verdictLabel(fate, "ubw-first"), fate.defense.name);
  assert.equal(verdictLabel(fate, "nope"), null);
  assert.deepEqual(parseVerdicts('{"fate-series":"zero-first","steins-gate":"bogus","x":"y"}'), { "fate-series": "zero-first" });
  assert.deepEqual(parseVerdicts("not json"), {});
  assert.match(courtCardPath("fate-series", "zero-first"), /view=court&slug=fate-series&camp=zero-first/);
  assert.equal(courtSharePath("fate-series", "zero-first"), "/court?slug=fate-series&camp=zero-first");
});

const item = (over) => ({ id: "1", title: "X Season 2 announced", summary: "", url: "https://example.com/a", source: "ANN", publishedAt: "2026-12-20T00:00:00Z", category: "renewal", franchiseSlug: "one-piece", ...over });

test("panic tiers + level thresholds", () => {
  const tiers = panicTiers(28);
  assert.deepEqual(tiers.map((t) => t.id), ["casual", "grind", "no-sleep"]);
  assert.deepEqual(tiers.map((t) => t.daysNeeded), [14, 5, 2]);
  assert.equal(panicLevel(null, false).level, "unrated-no-date");
  assert.equal(panicLevel(null, true).level, "unrated-no-total");
  assert.equal(panicLevelLabel("unrated-no-total"), null);
  assert.match(panicLevelLabel("unrated-no-date"), /unrated/);
  assert.equal(parsePanicLevel("unknown-date"), "unrated-no-date");
  assert.equal(parsePanicLevel("bogus"), null);
  assert.equal(panicLevel(0.5, true).level, "calm");
  assert.equal(panicLevel(2, true).level, "watchful");
  assert.equal(panicLevel(5, true).level, "panic");
  assert.equal(panicLevel(9, true).level, "meltdown");
});

test("panic entries: renewal+matched only, TBA honest, dated countdown, unknown total withheld", () => {
  const now = new Date("2026-12-27T12:00:00Z");
  const items = [
    item({ id: "a", title: "One Piece Season 2 announced for January 20, 2027" }),
    item({ id: "b", category: "trailer", title: "One Piece trailer" }),
    item({ id: "c", franchiseSlug: null, title: "Other Season 2 announced" }),
    item({ id: "d", franchiseSlug: "bleach", title: "Bleach Season 2 announced", publishedAt: "2026-12-21T00:00:00Z" }),
  ];
  const entries = buildPanicEntries(items, (s) => s, { "one-piece": { totalEpisodes: 100, fillerEpisodes: 10 } }, now);
  assert.equal(entries.length, 2);
  const op = entries.find((e) => e.slug === "one-piece");
  assert.equal(op.premiereDate, "2027-01-20");
  assert.equal(op.daysLeft, 24);
  assert.equal(op.hours, 36); // (100-10)*24/60
  assert.equal(op.tiers.length, 3);
  const bleach = entries.find((e) => e.slug === "bleach");
  assert.equal(bleach.premiereDate, null);
  assert.equal(bleach.daysLeft, null);
  assert.equal(bleach.level, "unrated-no-date");
  assert.equal(bleach.totalEpisodes, null);
  assert.deepEqual(bleach.tiers, []);
  assert.match(panicCardPath("one-piece", op.level), /view=panic&slug=one-piece/);
  assert.equal(panicSharePath("one-piece", op.level), `/panic?slug=one-piece&level=${op.level}`);
  assert.deepEqual(buildPanicEntries([], (s) => s, {}), []);
});

test("feed xml: escaping, pubDate only with real date, guid/category", () => {
  const xml = buildRss({ title: "A & B", link: "https://aniwatchorder.cc", description: "d <x>", entries: [
    { title: "T & <tag>", link: "https://example.com/?a=1&b=2", guid: "news:1", description: "desc", pubDate: "2026-12-26T00:00:00Z", category: "New Season" },
    { title: "No date", link: "https://example.com/2", guid: "chart:1", description: "desc", pubDate: null },
    { title: "Bad date", link: "https://example.com/3", guid: "chart:2", description: "desc", pubDate: "garbage" },
  ]});
  assert.match(xml, /^<\?xml version="1\.0"/);
  assert.match(xml, /A &amp; B/);
  assert.match(xml, /T &amp; &lt;tag&gt;/);
  assert.equal((xml.match(/<pubDate>/g) ?? []).length, 1);
  assert.match(xml, /<guid isPermaLink="false">news:1<\/guid>/);
  assert.match(xml, /feed\.xml" rel="self"/);
  assert.equal(escapeXml(`"'&<>`), "&quot;&apos;&amp;&lt;&gt;");
});

test("franchise news: matched only, latest/count, sort desc", () => {
  const items = [
    item({ id: "1", publishedAt: "2026-12-20T00:00:00Z" }),
    item({ id: "2", publishedAt: "2026-12-25T00:00:00Z" }),
    item({ id: "3", franchiseSlug: "bleach", publishedAt: "2026-12-24T00:00:00Z" }),
    item({ id: "4", franchiseSlug: null }),
  ];
  assert.deepEqual(newsForFranchise(items, "one-piece").map((i) => i.id), ["2", "1"]);
  assert.deepEqual(newsForFranchise(items, "naruto"), []);
  assert.deepEqual(franchisesWithNews(items), [
    { slug: "one-piece", count: 2, latest: "2026-12-25T00:00:00Z", sitemapEligible: true },
    { slug: "bleach", count: 1, latest: "2026-12-24T00:00:00Z", sitemapEligible: true },
  ]);
  // Sitemap gate: lone non-major story is ineligible; lone renewal is in.
  const lone = franchisesWithNews([item({ id: "9", category: "trailer", franchiseSlug: "naruto" })]);
  assert.equal(lone[0].sitemapEligible, false);
  const loneMajor = franchisesWithNews([item({ id: "10", category: "announcement", franchiseSlug: "naruto" })]);
  assert.equal(loneMajor[0].sitemapEligible, true);
});

test("thin-guide audit + enrichment next 5 from existing data only", () => {
  const audit = auditGuides();
  assert.equal(audit.length, 37);
  assert.equal(audit.filter((a) => a.curated).length, 10);
  assert.equal(audit.filter((a) => a.editorial).length, 12);
  assert.equal(audit.filter((a) => a.debate).length, 4);
  const thin = audit.filter((a) => a.thin);
  assert.ok(thin.length >= 20, `thin ${thin.length}`);
  assert.ok(!audit.find((a) => a.slug === "fate-series").thin);
  assert.ok(audit.find((a) => a.slug === "jujutsu-kaisen").thin);
  assert.deepEqual(ENRICHED_SLUGS, ["attack-on-titan", "demon-slayer", "jujutsu-kaisen", "my-hero-academia", "chainsaw-man"]);
  for (const slug of ENRICHED_SLUGS) {
    const e = guideEnrichment(slug);
    assert.ok(e && e.description && e.coverImage, slug);
    assert.ok(e.tierLabel, `${slug} tier`);
  }
  assert.ok(guideEnrichment("attack-on-titan").curated);
  assert.ok(guideEnrichment("jujutsu-kaisen").dna.length === 5);
  assert.equal(guideEnrichment("my-hero-academia").dna, null); // no profile in data: honest null
  assert.equal(guideEnrichment("fate-series"), null); // not in enriched set
  assert.equal(guideEnrichment("nope"), null);
  assert.ok(guideEnrichment("jujutsu-kaisen").thin);
  assert.ok(!guideEnrichment("attack-on-titan").thin);
  assert.match(guideEnrichment("jujutsu-kaisen").catchupNote, /calculator above/);
  assert.doesNotMatch(guideEnrichment("jujutsu-kaisen", { hasCalculator: false }).catchupNote, /calculator above/);
});

test("card truncate word-boundary + loose news match tightened", () => {
  assert.equal(truncateWords("short", 60), "short");
  assert.equal(truncateWords("alpha beta gamma delta", 12), "alpha beta...");
  assert.equal(truncateWords("supercalifragilistic", 5), "super...");
  const fr = [{ slug: "fate-series", name: "Fate Series" }, { slug: "cyberpunk-edgerunners", name: "Cyberpunk: Edgerunners" }];
  assert.equal(matchFranchise("Fate/strange Fake gets new trailer", fr), "fate-series");
  assert.equal(matchFranchise("A fate worse than death for the studio", fr), null);
  assert.equal(matchFranchise("Cyberpunk 2077 patch notes released", fr), null);
  assert.equal(matchFranchise("Cyberpunk: Edgerunners season 2 announced", fr), "cyberpunk-edgerunners");
});
