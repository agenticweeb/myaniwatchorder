import test from "node:test";
import assert from "node:assert/strict";
import { importanceScore, sortNews, availableCategories, pickHero } from "../src/lib/news.ts";
import { chartYears, primaryChartYear, currentSeasonInfo } from "../src/lib/dynamic-date.ts";
const now = new Date("2026-12-27T12:00:00Z");
const item = (over={}) => ({ id: Math.random().toString(), title:"X", summary:"", url:"https://example.com",
  source:"MyAnimeList", publishedAt:"2026-12-27T11:00:00Z", category:"other", image:null, franchiseSlug:null, ...over });
test("importance: announcement+franchise+image+ANN beats fresh filler", () => {
  const big = item({category:"announcement", franchiseSlug:"frieren", image:"https://x/y.jpg", source:"Anime News Network", publishedAt:"2026-12-26T12:00:00Z"});
  const small = item({});
  assert.ok(importanceScore(big, now) > importanceScore(small, now));
});
test("importance category order renewal > trailer > delay > other", () => {
  const s = c => importanceScore(item({category:c}), now);
  assert.ok(s("renewal") > s("trailer") && s("trailer") > s("delay") && s("delay") > s("other"));
});
test("sort importance vs date differ; sensitive sinks and never hero", () => {
  const oldBig = item({id:"big", category:"renewal", publishedAt:"2026-12-25T12:00:00Z"});
  const freshSmall = item({id:"small", publishedAt:"2026-12-27T11:30:00Z"});
  const death = item({id:"death", title:"Creator dies at 80", category:"announcement", franchiseSlug:"x", image:"i", source:"Anime News Network"});
  assert.equal(sortNews([freshSmall, oldBig], "importance", now)[0].id, "big");
  assert.equal(sortNews([oldBig, freshSmall], "date", now)[0].id, "small");
  assert.notEqual(pickHero([death, freshSmall], now).hero.id, "death");
});
test("availableCategories hides empty lanes, counts real ones", () => {
  const lanes = availableCategories([item({category:"trailer"}), item({category:"trailer"}), item({})]);
  assert.deepEqual(lanes, [{cat:"trailer",count:2},{cat:"other",count:1}]);
});
test("dynamic years roll Dec/Jan/mid-year", () => {
  assert.deepEqual(chartYears(new Date("2026-12-27T00:00:00Z")), [2026,2027]);
  assert.deepEqual(chartYears(new Date("2027-01-05T00:00:00Z")), [2026,2027]);
  assert.deepEqual(chartYears(new Date("2027-06-01T00:00:00Z")), [2027]);
  assert.equal(primaryChartYear(new Date("2027-06-01T00:00:00Z")), 2027);
  const s = currentSeasonInfo(new Date("2026-12-27T00:00:00Z"));
  assert.equal(s.slug, "winter-2027"); assert.equal(s.isRunning, true);
});
import { classifyNews, clusterNews, rankedNews } from "../src/lib/news.ts";
import { categorize, dedupeNews } from "../scripts/fetch-news.mjs";
test("classifier: season2 announced=renewal, manga chapter/finale/streaming != renewal", () => {
  assert.equal(classifyNews("Ghost Meets Gal! Season 2 Anime Announced for 2027"), "renewal");
  assert.equal(classifyNews("A Tale of the Secret Saint Anime Gets 2nd Season"), "renewal");
  assert.equal(classifyNews("Black Clover Anime Gets 'Final Season'"), "renewal");
  assert.equal(classifyNews("What Chapter Does Black Clover Season 2 End On? Where to Start the Manga"), "other");
  assert.equal(classifyNews("Blue Box Season 2 Finale Preview Teases Valentine's Day"), "other");
  assert.equal(classifyNews("One-Punch Man Season 3 Part 2 to Stream on Hulu"), "other");
  assert.equal(categorize("Ghost Meets Gal! Season 2 Anime Announced for 2027"), "renewal");
  assert.equal(categorize("What Chapter Does Black Clover Season 2 End On?"), "other");
});
test("importance: franchise boost only renewal/announcement; low-signal penalized", () => {
  const teaser = item({category:"trailer", franchiseSlug:"detective-conan"});
  const plainTeaser = item({category:"trailer"});
  assert.equal(importanceScore(teaser, now), importanceScore(plainTeaser, now));
  const illo = item({category:"other", franchiseSlug:"demon-slayer", title:"Demon Slayer Christmas Illustration"});
  assert.ok(importanceScore(illo, now) < importanceScore(item({}), now));
  const collab = item({category:"announcement", title:"Show Collab Visual Celebrates Finale"});
  assert.ok(importanceScore(collab, now) < importanceScore(item({category:"announcement"}), now));
});
test("cluster: same story one card, distinct stories stay", () => {
  const a = item({id:"a", title:"Black Clover Anime Gets Final Season", category:"renewal"});
  const b = item({id:"b", title:"What Chapter Does Black Clover Season 2 End On", category:"other"});
  const c = item({id:"c", title:"Firefly Wedding Season 2 Announced", category:"renewal"});
  const clustered = rankedNews([b, c, a], now);
  assert.equal(clustered.length, 2);
  assert.equal(clustered.find(i=>i.id==="a").clusterCount, 2);
  assert.equal(clusterNews([a, c]).length, 2);
});
test("dynamic: primary lags in January; Winter running in December, Spring countdown", () => {
  assert.equal(primaryChartYear(new Date("2027-01-15T00:00:00Z")), 2026);
  assert.equal(primaryChartYear(new Date("2027-02-01T00:00:00Z")), 2027);
  const dec = currentSeasonInfo(new Date("2026-12-27T00:00:00Z"));
  assert.equal(dec.slug, "winter-2027"); assert.equal(dec.isRunning, true);
  assert.ok(dec.daysToStart < 0); assert.equal(dec.nextLabel, "Spring");
  assert.ok(dec.daysToNext > 60 && dec.daysToNext < 70);
  const jan = currentSeasonInfo(new Date("2027-01-15T00:00:00Z"));
  assert.equal(jan.slug, "winter-2027"); assert.equal(jan.isRunning, true);
  const mar = currentSeasonInfo(new Date("2027-03-10T00:00:00Z"));
  assert.equal(mar.slug, "spring-2027"); assert.equal(mar.nextLabel, "Summer");
});

test("cluster borrow: image/slug only from same-category duplicates", () => {
  const rep = item({id:"rep", title:"Black Clover Anime Gets Final Season", category:"renewal"});
  const other = item({id:"oth", title:"What Chapter Does Black Clover Season 2 End On", category:"other",
    image:"https://x/other.jpg", franchiseSlug:"black-clover"});
  const [clustered] = clusterNews([rep, other]);
  assert.equal(clustered.clusterCount, 2);
  assert.equal(clustered.image, null);
  assert.equal(clustered.franchiseSlug, null);
  const same = item({id:"same", title:"Black Clover Final Season Announced", category:"renewal",
    image:"https://x/same.jpg", franchiseSlug:"black-clover"});
  const [borrowed] = clusterNews([item({id:"rep2", title:"Black Clover Anime Gets Final Season", category:"renewal"}), same]);
  assert.equal(borrowed.image, "https://x/same.jpg");
  assert.equal(borrowed.franchiseSlug, "black-clover");
});
test("fetch dedupe borrow: image/slug only from same-category duplicates", () => {
  const base = { summary:"", source:"ANN", publishedAt:"2026-12-27T11:00:00Z", image:null, franchiseSlug:null };
  const rep = { ...base, id:"a", url:"https://example.com/a", title:"Black Clover Anime Gets Final Season", category:"renewal" };
  const other = { ...base, id:"b", url:"https://example.com/b", title:"Black Clover Anime Gets Final Season Guide",
    category:"other", image:"https://x/other.jpg", franchiseSlug:"black-clover" };
  const [kept] = dedupeNews([rep, other]);
  assert.equal(kept.image, null);
  assert.equal(kept.franchiseSlug, null);
  const same = { ...other, id:"c", url:"https://example.com/c", category:"renewal", image:"https://x/same.jpg" };
  const [borrowed] = dedupeNews([{ ...rep }, same]);
  assert.equal(borrowed.image, "https://x/same.jpg");
  assert.equal(borrowed.franchiseSlug, "black-clover");
});
