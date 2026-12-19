import { test } from "node:test";
import assert from "node:assert/strict";
import { parseVibePrompt, splitClauses } from "../src/lib/vibe/parser.ts";
import {
  explainCandidate,
  isSequelTitle,
  rankCandidates,
  relaxationSteps,
} from "../src/lib/vibe/rank.ts";

// --- Parser vocabulary (the live failures: cooking/school unparsed) ---

test("cozy fantasy with cooking -> Slice of Life + Fantasy + Food tag", () => {
  const { constraints: c } = parseVibePrompt("cozy fantasy with cooking");
  assert.ok(c.genres.includes("Slice of Life"));
  assert.ok(c.genres.includes("Fantasy"));
  assert.ok(c.tags.includes("Food"));
});

test("funny school romance -> Comedy + Romance + School tag", () => {
  const { constraints: c } = parseVibePrompt("funny school romance");
  assert.ok(c.genres.includes("Comedy"));
  assert.ok(c.genres.includes("Romance"));
  assert.ok(c.tags.includes("School"));
});

test("expanded vocabulary maps to real AniList tags", () => {
  const cases = [
    ["military war drama", "Military"],
    ["space opera with aliens", "Space Opera"],
    ["cyberpunk city", "Cyberpunk"],
    ["idol music show", "Music"],
    ["gaming esports team", "Esports"],
    ["vampire romance", "Vampire"],
    ["zombie survival", "Survival"],
    ["samurai swordplay", "Samurai"],
    ["ninja action", "Ninja"],
    ["pirate adventure", "Pirates"],
    ["post-apocalyptic dystopia", "Dystopian"],
    ["android robots", "Robots"],
    ["magic school", "School"],
    ["dungeon crawling guild", "Dungeon"],
    ["farming and fishing in the countryside", "Agriculture"],
    ["camping outdoors", "Camping"],
    ["political thriller", "Politics"],
    ["mafia and yakuza gangs", "Mafia"],
    ["delinquent martial arts", "Delinquents"],
    ["gambling casino", "Gambling"],
    ["workplace office romance", "Work"],
    ["parenting a kid", "Parenting"],
    ["cats and pets", "Animals"],
    ["trains and aviation", "Trains"],
    ["reincarnation regression", "Reincarnation"],
    ["demons and angels", "Demons"],
  ];
  for (const [prompt, tag] of cases) {
    const { constraints: c } = parseVibePrompt(prompt);
    assert.ok(c.tags.includes(tag) || c.genres.includes(tag), `"${prompt}" should include ${tag}, got tags=${c.tags} genres=${c.genres}`);
  }
});

test("general negations beyond harem/isekai", () => {
  const { constraints: c } = parseVibePrompt("dark mystery without harem or isekai");
  assert.ok(c.genres.includes("Psychological"));
  assert.ok(c.genres.includes("Mystery"));
  assert.ok(c.excludedTags.includes("Harem"));
  assert.ok(c.excludedTags.includes("Isekai"));

  const c2 = parseVibePrompt("action comedy, no romance, without school").constraints;
  assert.ok(c2.genres.includes("Action"));
  assert.ok(c2.excludedGenres.includes("Romance"));
  assert.ok(c2.excludedTags.includes("School"));
  assert.ok(!c2.genres.includes("Romance"));

  const c3 = parseVibePrompt("horror but not gore").constraints;
  assert.ok(c3.genres.includes("Horror"));
});

test("splitClauses keeps positive text after negation", () => {
  const { positive, negative } = splitClauses("mystery without romance but with action");
  assert.ok(negative.includes("romance"));
  assert.ok(positive.includes("action"));
});

// --- Reference + modifiers ---

test("reference with shorter modifier is relative, not absolute cap", () => {
  const parsed = parseVibePrompt("something like Made in Abyss but shorter");
  assert.equal(parsed.reference, "made in abyss");
  assert.ok(parsed.modifiers.includes("shorter"));
  assert.equal(parsed.constraints.shorterThanReference, true);
  assert.equal(parsed.constraints.maxEpisodes, undefined);
});

test("reference title words do not add genres; darker modifier does", () => {
  const parsed = parseVibePrompt("like Gundam but darker");
  assert.equal(parsed.reference, "gundam");
  assert.ok(!parsed.constraints.genres.includes("Mecha"));
  assert.ok(parsed.constraints.genres.includes("Psychological"));
});

test("explicit episode/score/year constraints", () => {
  const c = parseVibePrompt("sci-fi under 13 episodes, rated 8.5+, from 2016").constraints;
  assert.equal(c.maxEpisodes, 13);
  assert.equal(c.minScore, 8.5);
  assert.equal(c.yearRange.startYear, 2016);

  const c2 = parseVibePrompt("highly rated sci-fi from the 2010s").constraints;
  assert.equal(c2.minScore, 8);
  assert.deepEqual([c2.yearRange.startYear, c2.yearRange.endYear], [2010, 2019]);
});

// --- Ranking: the four bad live results, as fixtures ---

const media = (over) => ({
  id: 1, title: { english: "X" }, format: "TV", episodes: 12,
  averageScore: 80, popularity: 100000, genres: [], tags: [],
  startDate: { year: 2015 }, ...over,
});

test("sci-fi 2010s: entry-point sci-fi beats Gintama Season 3", () => {
  const { constraints } = parseVibePrompt("a highly rated sci-fi from the 2010s");
  const gintamaS3 = media({
    id: 20996, title: { english: "Gintama Season 3" }, episodes: 51,
    averageScore: 90, popularity: 200000,
    genres: ["Action", "Comedy", "Sci-Fi"], startDate: { year: 2015 },
  });
  const steinsGate = media({
    id: 9253, title: { english: "Steins;Gate" }, episodes: 24,
    averageScore: 91, popularity: 700000,
    genres: ["Drama", "Psychological", "Sci-Fi"], startDate: { year: 2011 },
  });
  const ranked = rankCandidates([gintamaS3, steinsGate], { constraints, isReferenceQuery: false });
  assert.equal(ranked[0].media.id, 9253);
});

test("funny school romance: first season beats Fruits Basket The Final Season", () => {
  const { constraints } = parseVibePrompt("funny school romance");
  const fruitsFinal = media({
    id: 124194, title: { english: "Fruits Basket The Final Season" },
    averageScore: 89, genres: ["Comedy", "Drama", "Romance", "Slice of Life"],
    tags: [{ name: "School", rank: 60 }],
  });
  const toradora = media({
    id: 4224, title: { english: "Toradora!" }, episodes: 25,
    averageScore: 84, genres: ["Comedy", "Drama", "Romance", "Slice of Life"],
    tags: [{ name: "School", rank: 90 }],
  });
  const ranked = rankCandidates([fruitsFinal, toradora], { constraints, isReferenceQuery: false });
  assert.equal(ranked[0].media.id, 4224);
});

test("cozy fantasy cooking: Food-tagged fantasy beats Violet Evergarden movie", () => {
  const { constraints } = parseVibePrompt("cozy fantasy with cooking");
  const violetMovie = media({
    id: 103047, title: { english: "Violet Evergarden: the Movie" }, format: "MOVIE",
    episodes: 1, averageScore: 87,
    genres: ["Drama", "Fantasy", "Slice of Life"], tags: [{ name: "War", rank: 50 }],
  });
  const dungeonMeshi = media({
    id: 153518, title: { english: "Delicious in Dungeon" }, episodes: 24,
    averageScore: 86, genres: ["Action", "Adventure", "Comedy", "Fantasy"],
    tags: [{ name: "Food", rank: 95 }],
  });
  const ranked = rankCandidates([violetMovie, dungeonMeshi], { constraints, isReferenceQuery: false });
  // Violet has no Food tag: hard-filtered when tag match is required.
  assert.equal(ranked.length, 1);
  assert.equal(ranked[0].media.id, 153518);
  assert.ok(ranked[0].reasons.some((r) => r.includes("Food")));
});

test("dark mystery: sequel demoted, exclusions honored", () => {
  const { constraints } = parseVibePrompt("a dark mystery without harem or isekai");
  const owariS2 = media({
    id: 21745, title: { english: "Owarimonogatari Second Season" }, episodes: 7,
    averageScore: 89, genres: ["Mystery", "Psychological", "Supernatural"],
    tags: [{ name: "Harem", rank: 40 }],
  });
  const monster = media({
    id: 19, title: { english: "Monster" }, episodes: 74,
    averageScore: 87, genres: ["Drama", "Mystery", "Psychological"],
    tags: [{ name: "Crime", rank: 70 }],
  });
  const ranked = rankCandidates([owariS2, monster], { constraints, isReferenceQuery: false });
  assert.equal(ranked.length, 1); // harem-tagged sequel excluded outright
  assert.equal(ranked[0].media.id, 19);
});

test("sequel demotion is soft: sequels still rank when pool is small", () => {
  const { constraints } = parseVibePrompt("mystery");
  const sequel = media({
    id: 2, title: { english: "Some Mystery Season 2" },
    genres: ["Mystery"], averageScore: 88,
  });
  const ranked = rankCandidates([sequel], { constraints, isReferenceQuery: false });
  assert.equal(ranked.length, 1);
  assert.ok(isSequelTitle("Fruits Basket The Final Season"));
  assert.ok(isSequelTitle("Show Part 2"));
  assert.ok(!isSequelTitle("Steins;Gate"));
  assert.ok(!isSequelTitle("Season of the Witch"));
});

test("reference query: shorter-than-reference filter + explanation", () => {
  const parsed = parseVibePrompt("something like Made in Abyss but shorter");
  const reference = media({
    id: 97986, title: { english: "Made in Abyss" }, episodes: 13,
    genres: ["Adventure", "Drama", "Fantasy"],
    tags: [{ name: "Survival", rank: 80 }],
  });
  const nausicaa = media({
    id: 572, title: { english: "Nausicaä of the Valley of the Wind" }, format: "MOVIE",
    episodes: 1, averageScore: 81, genres: ["Adventure", "Drama", "Fantasy"],
    tags: [{ name: "Survival", rank: 60 }],
  });
  const shortTv = media({
    id: 999, title: { english: "Short Adventure" }, episodes: 12,
    averageScore: 82, genres: ["Adventure", "Fantasy"],
    tags: [{ name: "Survival", rank: 85 }],
  });
  const tooLong = media({
    id: 1000, title: { english: "Long Adventure" }, episodes: 50,
    averageScore: 90, genres: ["Adventure", "Fantasy"],
  });
  const ctx = { constraints: parsed.constraints, reference, isReferenceQuery: true };
  const ranked = rankCandidates([nausicaa, shortTv, tooLong], ctx, {
    requireGenreMatch: false, requireTagMatch: false,
  });
  assert.ok(!ranked.some((r) => r.media.id === 1000), "longer than reference filtered");
  assert.equal(ranked[0].media.id, 999, "TV entry point beats movie by default");
  const reasons = explainCandidate(shortTv, ctx);
  assert.ok(reasons[0].includes("Similar to Made in Abyss"));
  assert.ok(reasons.some((r) => r.includes("12 eps vs 13")));
});

// --- Relaxation ---

test("relaxation steps drop tags, year, score, episodes — never exclusions", () => {
  const { constraints } = parseVibePrompt(
    "cozy fantasy with cooking from the 2010s, highly rated, under 13 episodes, without harem"
  );
  const steps = relaxationSteps(constraints);
  assert.equal(steps[0].label, "exact");
  assert.ok(steps.some((s) => s.label === "dropped tag filters"));
  assert.ok(steps.some((s) => s.label === "dropped year range"));
  assert.ok(steps.some((s) => s.label === "dropped score floor"));
  const last = steps[steps.length - 1].constraints;
  assert.deepEqual(last.tags, []);
  assert.equal(last.yearRange, undefined);
  assert.equal(last.minScore, undefined);
  assert.ok(last.excludedTags.includes("Harem"), "exclusions never relaxed");
});
