import assert from "node:assert/strict";
import test from "node:test";
import { TYPES, buildPost, loadArcFacts, pickNiche, pickWorst, rotationFor, shortTitle } from "../scripts/publish-content.mjs";
import { formatBluesky, formatXPack, isLowSignalNews, shortenWords } from "../scripts/publish-news.mjs";

const item = (id, score, pop, genres = ["Action"], extra = {}) => ({
  id, averageScore: score, popularity: pop, favourites: pop / 10, trending: id,
  title: { english: `Show ${id}` }, genres, status: "FINISHED",
  coverImage: { large: `https://example.com/${id}.jpg` }, relations: { edges: [] }, ...extra,
});
const ctx = {
  year: 2026,
  items: [item(1, 90, 100000), item(2, 47, 17000, ["Romance"]), item(3, 55, 30000),
    item(4, 85, 20000, ["Sports"]), item(5, 60, 900, ["Horror"]), item(6, 88, 15000, ["Mecha"])],
  characters: [{ id: 1, name: "A", favourites: 100, mediaTitle: "X" }, { id: 2, name: "B", favourites: 90, mediaTitle: "Y" }],
  studios: [{ id: 1, name: "S1", favourites: 100, avgScore: 82, topTitle: "T1" }, { id: 2, name: "S2", favourites: 90, avgScore: 80, topTitle: "T2" }],
  news: [{ id: "n1", title: "Big renewal", summary: "s", url: "https://example.com", source: "Anime News Network", category: "renewal", publishedAt: "2026-12-30T00:00:00Z", franchiseSlug: "x", image: "https://example.com/n.jpg" }],
  publishedNews: { posted: {} },
  archive: { 2015: [item(9, 89, 50000)] },
};

test("rotation: 21 slots over 7 days, never adjacent repeat, all formats cycle", () => {
  const seq = [];
  for (let d = 0; d < 7; d++) for (let s = 0; s < 3; s++) seq.push(rotationFor(new Date(Date.UTC(2026, 11, 28 + d)), s).type);
  assert.equal(seq.length, 21);
  for (let i = 1; i < seq.length; i++) assert.notEqual(seq[i], seq[i - 1], `adjacent repeat at ${i}`);
  assert.ok(new Set(seq).size >= 14, "variety across a week");
  assert.ok(seq.filter((t) => t === "news").length <= 7, "news max 1/3 slots");
  assert.equal(TYPES.length, 20);
});

test("worst-rated: honest popularity floor, obscure low scores excluded", () => {
  assert.equal(pickWorst(ctx.items).id, 2); // 47% at 17k, not 60% at 900
  assert.equal(pickWorst([item(9, 30, 100)]), null);
});

test("niche genre: best in genre only", () => {
  assert.equal(pickNiche(ctx.items, "Sports").id, 4);
  assert.equal(pickNiche(ctx.items, "Mecha").id, 6);
  assert.equal(pickNiche(ctx.items, "Horror"), null); // below floor
});

test("every format builds a fan post with hook, numbers, question, image", () => {
  for (const type of TYPES) {
    const post = buildPost(type, ctx, new Date("2026-12-30T12:00:00Z"), 0);
    assert.ok(post, `${type} builds`);
    assert.ok(post.hook || post.category, `${type} hook`);
    assert.ok(post.question || post.category, `${type} question`);
    assert.ok(post.image, `${type} image`);
    assert.ok(post.url.startsWith("http"), `${type} url`);
  }
});

test("daily game post never spoils the answer", () => {
  const post = buildPost("daily-game", ctx, new Date("2026-12-30T12:00:00Z"), 0);
  assert.ok(!/\d+(\.\d+)?%/.test(`${post.title} ${post.summary}`), "no answer % in post");
});

test("formatter keeps summary numbers on Bluesky and X, drops via first", () => {
  const post = buildPost("studio-wars", ctx, new Date("2026-12-30T12:00:00Z"), 0);
  const bsky = formatBluesky(post);
  assert.ok(bsky.includes("avg 82%"), "studio stats survive Bluesky formatter");
  assert.ok([...bsky].length <= 300);
  const [main] = formatXPack(post);
  assert.ok(main.includes("avg 82%"), "studio stats survive X formatter");
  assert.ok(!main.includes("http"), "X main stays link-free");
});

test("word-boundary shortening never cuts mid-word", () => {
  assert.equal(shortenWords("Even the Student Council Has Its Holes!", 28), "Even the Student Council");
  assert.equal(shortTitle("Re:ZERO -Starting Life in Another World- Season 4", 34), "Re:ZERO Season 4");
  assert.ok(!shortTitle("The Exiled Heavy Knight Knows How to Game the System", 36).includes("…"));
  assert.equal(shortTitle("The Villainess Is Adored by the Prince of the Neighbor Kingdom"), "The Adored Villainess");
  assert.equal(shortTitle("STEEL BALL RUN JoJo's Bizarre Adventure", 34), "Steel Ball Run (JoJo)");
});

test("casting news is low-signal and never takes the news slot", () => {
  const casting = { id: "c1", title: "Big Show Anime Casts Famous Voice", summary: "s", url: "https://example.com", source: "Anime News Network", category: "announcement", publishedAt: "2026-12-30T00:00:00Z", franchiseSlug: "x", image: "https://example.com/c.jpg" };
  assert.ok(isLowSignalNews(casting));
  const post = buildPost("news", { ...ctx, news: [casting] }, new Date("2026-12-30T12:00:00Z"), 0);
  assert.notEqual(post.type, "news", "falls back instead of posting casting filler");
});

test("countdown without real nextAiring swaps format, never lies", () => {
  const post = buildPost("countdown", ctx, new Date("2026-12-30T12:00:00Z"), 0);
  assert.ok(!/drops in|dropping episodes/.test(`${post.hook} ${post.title}`));
  const airing = { ...ctx, items: [item(7, 85, 90000, ["Action"], { status: "RELEASING", nextAiringEpisode: { airingAt: Math.floor(Date.parse("2026-12-31T12:00:00Z") / 1000), episode: 9 } })] };
  const real = buildPost("countdown", airing, new Date("2026-12-30T12:00:00Z"), 0);
  assert.ok(real.title.includes("episode 9 drops in about 24h"));
});

test("panic rejects streaming notices, needs mapped renewal numbers", () => {
  const streaming = { id: "s1", title: "One-Punch Man Season 3 Part 2 to Stream on Hulu", summary: "s", url: "https://example.com", source: "Anime News Network", category: "renewal", publishedAt: "2026-12-30T00:00:00Z", franchiseSlug: "one-punch-man", image: null };
  const post = buildPost("panic", { ...ctx, news: [streaming] }, new Date("2026-12-30T12:00:00Z"), 0);
  assert.notEqual(post.type, "panic");
});

test("roulette and tier name real arcs with real episode counts", () => {
  const arcs = loadArcFacts();
  assert.ok(arcs.length >= 40, `arc pool from maps (${arcs.length})`);
  assert.ok(arcs.some((a) => a.arcName.startsWith("Bount Arc") && a.eps === 45));
  assert.ok(arcs.some((a) => a.arcName === "G-8 Arc" && a.importance === "recommended" && a.eps === 11));
  const post = buildPost("roulette", { ...ctx, arcs }, new Date("2026-12-30T12:00:00Z"), 0);
  assert.ok(/\(\d+ eps\)/.test(post.title), post.title);
  const tier = buildPost("tier-list", { ...ctx, arcs }, new Date("2026-12-30T12:00:00Z"), 0);
  assert.ok(tier.summary.includes("G-8 Arc"), "S-tier candidate named");
});

test("portrait covers carry 3:4 aspect, cards 16:9", () => {
  const worst = buildPost("worst-rated", ctx, new Date("2026-12-30T12:00:00Z"), 0);
  assert.deepEqual(worst.imageAspect, { width: 3, height: 4 });
  const top = buildPost("top10", ctx, new Date("2026-12-30T12:00:00Z"), 0);
  assert.deepEqual(top.imageAspect, { width: 16, height: 9 });
});

test("forecast has no invented percentage", () => {
  const post = buildPost("forecast", ctx, new Date("2026-12-30T12:00:00Z"), 0);
  assert.ok(!/80% chance/.test(`${post.title} ${post.summary}`));
});

test("critic 7.7: court card slug valid + numbers, versus cards carry both sides", () => {
  const court = buildPost("court", ctx, new Date("2026-12-30T12:00:00Z"), 0);
  assert.ok(court.image.includes("view=court&slug=monogatari-series&camp=broadcast-order"), court.image);
  assert.ok(/15 entries, 119 episodes/.test(court.summary), court.summary);
  const duel = buildPost("character-duel", ctx, new Date("2026-12-30T12:00:00Z"), 0);
  assert.ok(duel.image.includes("view=versus") && duel.image.includes("a=A") && duel.image.includes("b=B"), duel.image);
  const studio = buildPost("studio-wars", ctx, new Date("2026-12-30T12:00:00Z"), 0);
  assert.ok(studio.image.includes("view=versus") && decodeURIComponent(studio.image).includes("avg 82%"), studio.image);
});

test("critic 7.7: news attribution preserved, own-data via clutter gone", () => {
  const news = { title: "Big Show Anime Gets Final Season Announced", summary: "A very long summary ".repeat(12),
    url: "https://www.animenewsnetwork.com/news/2026-12-26/big-show/.123456", source: "Anime News Network",
    category: "renewal", hook: "IT'S COMING BACK", question: "Hyped?" };
  const bsky = formatBluesky(news);
  assert.ok(bsky.includes("via Anime News Network: https://"), bsky);
  assert.ok([...bsky].length <= 300);
  const own = buildPost("trending", ctx, new Date("2026-12-30T12:00:00Z"), 0);
  assert.ok(!formatBluesky(own).includes("via AniList"), formatBluesky(own));
});

test("critic 7.7: entity cooldown + clean franchise names + hot-take stat", () => {
  const arcs = loadArcFacts();
  const post = buildPost("roulette", { ...ctx, arcs, recentEntities: ["naruto-shippuden"], recentImages: [] },
    new Date("2026-12-30T12:00:00Z"), 5);
  assert.ok(!post.title.includes("Shippuden"), post.title);
  assert.equal(shortTitle("Mushoku Tensei: Jobless Reincarnation Season 3", 44), "Mushoku Tensei Season 3");
  assert.equal(shortTitle("BLEACH: Thousand-Year Blood War - The Calamity", 44), "BLEACH TYBW");
  assert.equal(shortTitle("Frieren: Beyond Journey's End Season 2", 44), "Frieren Season 2");
  for (let cycle = 0; cycle < 4; cycle++) {
    const take = buildPost("hot-take", ctx, new Date("2026-12-30T12:00:00Z"), cycle);
    assert.ok(/\d/.test(take.summary), `hot take ${cycle} carries a stat: ${take.summary}`);
  }
  const war = buildPost("episode-war", { ...ctx, items: [item(11, 90, 200000), item(12, 88, 180000)] },
    new Date("2026-12-30T12:00:00Z"), 0);
  assert.ok(!/episode won the week|drop hit harder/i.test(`${war.hook} ${war.question}`));
  assert.ok(war.image.includes("view=versus"));
});

test("critic 8.2: tier/roulette images match format, no ellipsis in sim titles", () => {
  const tier = buildPost("tier-list", ctx, new Date("2026-12-30T12:00:00Z"), 0);
  assert.ok(tier.image.includes("view=tier"), tier.image);
  const roul = buildPost("roulette", ctx, new Date("2026-12-30T12:00:00Z"), 0);
  assert.ok(roul.image.includes("view=roulette"), roul.image);
  for (const type of TYPES) {
    const post = buildPost(type, ctx, new Date("2026-12-30T12:00:00Z"), 1);
    if (post) assert.ok(!`${post.title} ${post.summary}`.includes("…"), `${type} ellipsis`);
  }
});

test("critic 8.2: top10 movement arrows from diff, collecting without prev", () => {
  const withPrev = buildPost("top10", { ...ctx, prevItems: [item(6, 99, 90000), item(1, 89, 90000)], prevDate: "2026-12-25" }, new Date("2026-12-30T12:00:00Z"), 0);
  assert.ok(withPrev.title.includes("▲"), withPrev.title);
  assert.ok(withPrev.summary.includes("Movement vs 2026-12-25"));
  const noPrev = buildPost("top10", ctx, new Date("2026-12-30T12:00:00Z"), 0);
  assert.ok(noPrev.summary.includes("collecting"), noPrev.summary);
  assert.ok(!noPrev.title.includes("▲"));
});

test("critic 8.2: forecast needs airing relevance, honest fallback label", () => {
  const post = buildPost("forecast", ctx, new Date("2026-12-30T12:00:00Z"), 0);
  assert.equal(post.calendarType, "forecast");
  assert.equal(post.type, "hidden-gem");
  const airing = { ...ctx, items: [item(1, 90, 100000, ["Action"], { status: "RELEASING", nextAiringEpisode: { episode: 5, airingAt: Math.floor(Date.UTC(2027, 0, 2) / 1000) } }), ...ctx.items.slice(1)] };
  const real = buildPost("forecast", airing, new Date("2026-12-30T12:00:00Z"), 0);
  assert.equal(real.type, "forecast");
  assert.ok(real.summary.includes("Episode 5 lands"), real.summary);
  assert.ok(!real.summary.includes("trend score"));
});

test("critic 8.2: duel is photo-finish rivalry", () => {
  const post = buildPost("character-duel", ctx, new Date("2026-12-30T12:00:00Z"), 0);
  assert.ok(post.summary.includes("separated by only 10 favourites"), post.summary);
});

test("versus cards carry covers both sides + top titles", () => {
  const visual = { ...ctx, items: [item(1, 90, 200000), item(6, 88, 150000, ["Mecha"])],
    characters: [{ id: 1, name: "A", favourites: 100, mediaTitle: "Show A", image: "https://s4.anilist.co/a.png" },
      { id: 2, name: "B", favourites: 90, mediaTitle: "Show B", image: "https://s4.anilist.co/b.png" }],
    studios: [{ id: 1, name: "S1", favourites: 100, avgScore: 82, topTitle: "T1", topCover: "https://s4.anilist.co/t1.jpg" },
      { id: 2, name: "S2", favourites: 90, avgScore: 80, topTitle: "T2", topCover: "https://s4.anilist.co/t2.jpg" }] };
  for (const type of ["character-duel", "studio-wars", "episode-war"]) {
    const post = buildPost(type, visual, new Date("2026-12-30T12:00:00Z"), 0);
    assert.ok(post.image.includes("ca=") && post.image.includes("cb="), `${type} covers both sides: ${post.image}`);
  }
  const studio = buildPost("studio-wars", visual, new Date("2026-12-30T12:00:00Z"), 0);
  assert.ok(decodeURIComponent(studio.image).includes("ta=Top: T1"), "studio top title on card");
});
