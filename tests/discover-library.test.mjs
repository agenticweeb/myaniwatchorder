import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseLibraryFilters, libraryFilterParams, filterLibrary,
  libraryFacets, similarEntries, DEFAULT_FILTERS, dedupePicks, sortHiddenGems, entryHours,
} from "../src/lib/discover-library.ts";
import { faqSchema, itemListSchema, wordCount } from "../src/lib/seo/answers.ts";

const E = (id, over = {}) => ({
  anilistId: id, slug: `t${id}`, title: `Title ${id}`, coverImage: null,
  score: 80, popularity: 1000 * id, favourites: id, trending: id,
  format: "TV", genres: ["Action"], season: "WINTER", seasonYear: 2026,
  guideSlug: null, status: "FINISHED", episodes: 12, duration: 24, hasPrequel: false, ...over,
});
const pool = [
  E(1, { title: "Alpha", score: 90, genres: ["Action", "Drama"] }),
  E(2, { title: "Beta Movie", format: "MOVIE", score: 85, genres: ["Romance"], season: "SUMMER", seasonYear: 2019 }),
  E(3, { title: "Gamma", score: 60, genres: ["Action"], seasonYear: 2019 }),
  E(4, { title: "Delta", score: null, genres: ["Comedy"] }),
];

test("deep filters: type/genre/rating/year/season/search combine", () => {
  assert.deepEqual(filterLibrary(pool, { ...DEFAULT_FILTERS, format: "MOVIE" }).map((e) => e.anilistId), [2]);
  assert.deepEqual(filterLibrary(pool, { ...DEFAULT_FILTERS, genre: "Action", minScore: 80 }).map((e) => e.anilistId), [1]);
  assert.deepEqual(filterLibrary(pool, { ...DEFAULT_FILTERS, year: 2019, season: "SUMMER" }).map((e) => e.anilistId), [2]);
  assert.deepEqual(filterLibrary(pool, { ...DEFAULT_FILTERS, q: "alpha" }).map((e) => e.anilistId), [1]);
  assert.equal(filterLibrary(pool, DEFAULT_FILTERS).length, 4);
});

test("sorts: score default, popularity, newest, title", () => {
  assert.equal(filterLibrary(pool, DEFAULT_FILTERS)[0].anilistId, 1);
  assert.equal(filterLibrary(pool, { ...DEFAULT_FILTERS, sort: "popularity" })[0].anilistId, 4);
  assert.equal(filterLibrary(pool, { ...DEFAULT_FILTERS, sort: "newest" })[0].seasonYear, 2026);
  assert.equal(filterLibrary(pool, { ...DEFAULT_FILTERS, sort: "title" })[0].title, "Alpha");
});

test("URL params round-trip and reject garbage", () => {
  const f = parseLibraryFilters({ format: "movie", genre: "Romance", minScore: "85", year: "2019", season: "summer", sort: "popularity" });
  assert.deepEqual(f, { q: "", format: "MOVIE", genre: "Romance", minScore: 85, year: 2019, season: "SUMMER", status: "", length: "", sort: "popularity" });
  assert.deepEqual(parseLibraryFilters(new URLSearchParams(libraryFilterParams(f))), f);
  const bad = parseLibraryFilters({ year: "abc", season: "MONSOON", sort: "random", minScore: "999" });
  assert.equal(bad.year, null); assert.equal(bad.season, ""); assert.equal(bad.sort, "score"); assert.equal(bad.minScore, 100);
  assert.equal(libraryFilterParams(DEFAULT_FILTERS), "");
});

test("facets count formats/genres/years", () => {
  const facets = libraryFacets(pool);
  assert.deepEqual(facets.years, [2026, 2019]);
  assert.ok(facets.formats.includes("MOVIE"));
  assert.equal(facets.genres[0], "Action");
});

test("similar: genre overlap first, seed excluded, no zero-overlap", () => {
  const picks = similarEntries(pool, ["Action", "Drama"], new Set([1]));
  assert.deepEqual(picks.map((e) => e.anilistId), [3]);
});

test("answer schema builders + word count", () => {
  const faq = faqSchema([{ q: "What order?", a: "This one." }]);
  assert.equal(faq["@type"], "FAQPage");
  assert.equal(faq.mainEntity[0].acceptedAnswer.text, "This one.");
  const list = itemListSchema("Picks", "https://x.test/p", [{ name: "A", url: "https://x.test/a" }]);
  assert.equal(list.numberOfItems, 1);
  assert.equal(wordCount("one two  three"), 3);
});

test("status/length filters: unknown episodes never pass length", () => {
  const p2 = [E(1), E(2, { status: "RELEASING", episodes: 50 }), E(3, { episodes: null })];
  assert.deepEqual(filterLibrary(p2, { ...DEFAULT_FILTERS, status: "FINISHED" }).map(e=>e.anilistId), [3,1]);
  assert.deepEqual(filterLibrary(p2, { ...DEFAULT_FILTERS, length: "short" }).map(e=>e.anilistId), [1]);
  assert.deepEqual(filterLibrary(p2, { ...DEFAULT_FILTERS, length: "long" }).map(e=>e.anilistId), [2]);
  const f = parseLibraryFilters({ status: "finished", length: "short" });
  assert.equal(f.status, "FINISHED"); assert.equal(libraryFilterParams(f), "status=FINISHED&length=short");
});
test("similar excludes franchise + sequels, why line present; dedupe + gems overlooked", () => {
  const seed = E(1, { title: "Alpha", guideSlug: "alpha", genres: ["Action","Drama"] });
  const p2 = [seed, E(2,{title:"Alpha Season 2",guideSlug:"alpha",genres:["Action","Drama"]}),
    E(3,{title:"Beta Season 2",hasPrequel:true,genres:["Action","Drama"]}),
    E(4,{title:"Gamma",genres:["Action"],score:85}), E(5,{title:"Gamma Part 2",genres:["Action"],score:84})];
  const picks = similarEntries(p2, seed.genres, new Set([1]), 12, seed);
  assert.deepEqual(picks.map(e=>e.anilistId), [4]);
  assert.match(picks[0].why, /Shares Action/);
  assert.equal(dedupePicks([E(1,{title:"X"}),E(2,{title:"X Season 2"})]).length, 1);
  const gems = sortHiddenGems([E(1,{score:92,popularity:59000}), E(2,{score:85,popularity:1200})]);
  assert.equal(gems[0].anilistId, 2); // overlooked beats raw score
  assert.equal(entryHours(E(1)), 4.8);
});
