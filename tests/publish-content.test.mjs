import assert from "node:assert/strict";
import test from "node:test";
import { FILLER_FAMILY, TYPES, articleFor, buildPost, loadArcFacts, loadContext, pickNiche, pickWorst, rotationFor, shortTitle } from "../scripts/publish-content.mjs";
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
  studios: [{ id: 1, name: "S1", favourites: 100, avgScore: 82, sampledTitles: 25, topTitle: "T1" }, { id: 2, name: "S2", favourites: 90, avgScore: 80, sampledTitles: 25, topTitle: "T2" }],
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
  assert.equal(TYPES.length, 24);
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
  assert.ok(bsky.includes("82% average"), "studio stats survive Bluesky formatter");
  assert.ok([...bsky].length <= 300);
  const [main] = formatXPack(post);
  assert.ok(main.includes("82% average"), "studio stats survive X formatter");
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
  assert.ok(withPrev.title.includes("▲") || withPrev.summary.includes("▲"));
  const noPrev = buildPost("top10", ctx, new Date("2026-12-30T12:00:00Z"), 0);
  assert.ok(!`${noPrev.title} ${noPrev.summary}`.includes("collecting"), "no builder disclaimer in body");
  assert.ok(!noPrev.title.includes("▲"));
});

test("critic 8.2: forecast needs airing relevance, honest fallback label", () => {
  const post = buildPost("forecast", ctx, new Date("2026-12-30T12:00:00Z"), 0);
  assert.equal(post.calendarType, "forecast");
  assert.notEqual(post.type, "hidden-gem", "fallback never stacks a second gem");
  const airing = { ...ctx, items: [item(1, 90, 100000, ["Action"], { status: "RELEASING", nextAiringEpisode: { episode: 5, airingAt: Math.floor(Date.UTC(2027, 0, 2) / 1000) } }), ...ctx.items.slice(1)] };
  const real = buildPost("forecast", airing, new Date("2026-12-30T12:00:00Z"), 0);
  assert.equal(real.type, "forecast");
  assert.ok(real.summary.includes("Episode 5 lands"), real.summary);
  assert.ok(!real.summary.includes("trend score"));
});

test("critic 8.2: duel is photo-finish rivalry", () => {
  const post = buildPost("character-duel", ctx, new Date("2026-12-30T12:00:00Z"), 0);
  assert.ok(post.summary.includes("10 AniList character favourites apart"), post.summary);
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

test("fan panel: gem variants rotate, sequel warning, premise + why tonight", () => {
  const gemCtx = { ...ctx, snapshotDate: "2026-12-26", items: [
    item(20, 85, 20000, ["Drama"], { title: { english: "Quiet Show Season 2" }, season: "WINTER", seasonYear: 2026,
      relations: { edges: [{ relationType: "PREQUEL", node: { id: 19 } }] } }),
    item(21, 84, 21000, ["Comedy"]), item(22, 83, 22000, ["Action"]), item(23, 82, 23000, ["Horror"])] };
  const hooks = new Set(); const titles = new Set();
  for (let cycle = 0; cycle < 4; cycle++) {
    const post = buildPost("hidden-gem", gemCtx, new Date("2026-12-30T12:00:00Z"), cycle);
    hooks.add(post.hook); titles.add(post.title);
    assert.ok(!post.hook.includes("snapshot"), "no snapshot clutter in hook");
    assert.ok(/Queue it|Save it|Catch up|Start at|One sitting/.test(post.summary), `why tonight: ${post.summary}`);
  }
  assert.ok(hooks.size >= 3 && titles.size >= 3, "gem skeleton rotates");
  const sequel = buildPost("hidden-gem", { ...gemCtx, items: [gemCtx.items[0]] }, new Date("2026-12-30T12:00:00Z"), 0);
  assert.ok(sequel.summary.includes("sequel, start at S1"), sequel.summary);
  assert.ok(sequel.summary.includes("Winter 2026"), "curated premise present");
});

test("fan panel: source date off caption, CTA in Bluesky copy, X main link-free, grammar", () => {
  const post = buildPost("hidden-gem", { ...ctx, snapshotDate: "2026-12-26" }, new Date("2026-12-30T12:00:00Z"), 0);
  const bsky = formatBluesky(post);
  assert.ok(!bsky.includes("26 Dec") && !bsky.includes("2026-12-26"), `source date card-only: ${bsky}`);
  assert.ok(bsky.split("AniList").length - 1 <= 1, `source furniture varies, never repeats: ${bsky}`);
  assert.ok(bsky.includes("https://aniwatchorder.cc/charts/2026"), "CTA destination in copy");
  assert.ok(!formatXPack(post)[0].includes("http"), "X main stays link-free");
  assert.equal(articleFor(85), "an"); assert.equal(articleFor(72), "a");
  const cold = buildPost("start-cold", ctx, new Date("2026-12-30T12:00:00Z"), 0);
  assert.ok(!/\ba 8\d%/.test(`${cold.title} ${cold.summary}`), cold.title);
});

test("fan panel: top10 lists 1-10 compact, studio numbers without metric definition, scoped claims", () => {
  const many = { ...ctx, items: Array.from({ length: 12 }, (_, k) => item(k + 1, 95 - k, 100000 - k * 1000)) };
  const top = buildPost("top10", many, new Date("2026-12-30T12:00:00Z"), 0);
  for (let r = 1; r <= 10; r++) assert.ok(`${top.title} ${top.summary}`.includes(`${r} Show`), `rank ${r} listed`);
  assert.ok(/Crowd .* lists · aniwatchorder\.cc\/charts\/2026/.test(top.summary), `crowd number + link: ${top.summary}`); assert.ok(!top.title.includes("|"), "no pipes");
  assert.ok(top.hook.includes("2026"), "claim scoped to slate year");
  const studio = buildPost("studio-wars", ctx, new Date("2026-12-30T12:00:00Z"), 0);
  assert.ok(studio.summary.includes("82% average") && !/avg over|sampled|top-scored/.test(studio.summary), studio.summary);
});

test("fan panel: news thickened with stakes, stale news falls back", () => {
  const fresh = { id: "new", title: "Big Show Anime Gets Final Season", summary: "Announced after the finale",
    url: "https://example.com/new", source: "Anime News Network", category: "renewal",
    publishedAt: "2026-12-29T00:00:00Z", franchiseSlug: "big-show", image: "https://example.com/o.jpg" };
  const post = buildPost("news", { ...ctx, news: [fresh] }, new Date("2026-12-30T12:00:00Z"), 0);
  assert.ok(post.summary.includes("Endgame confirmed"), post.summary);
  assert.ok(!post.summary.includes("Reported"), "no date clutter in body");
  const stale = { ...fresh, id: "old", publishedAt: "2026-12-20T00:00:00Z" };
  const fallbackPost = buildPost("news", { ...ctx, news: [stale] }, new Date("2026-12-30T12:00:00Z"), 0);
  assert.notEqual(fallbackPost.type, "news", ">96h news never takes the slot");
  assert.equal(fallbackPost.calendarType, "news");
});

test("fan panel: franchise cap max 2/week in selectable picks", () => {
  const arcs = loadArcFacts();
  const post = buildPost("roulette", { ...ctx, arcs,
    recentEntities: ["one-piece", "one-piece", "naruto-shippuden", "naruto-shippuden"], recentImages: [] },
    new Date("2026-12-30T12:00:00Z"), 1);
  assert.ok(!/One Piece|Shippuden/.test(post.title), post.title);
});

test("panel 8.37: three readable structures, varied across posts", () => {
  const orders = new Set();
  for (const type of TYPES) {
    const post = buildPost(type, ctx, new Date("2026-12-30T12:00:00Z"), 0);
    if (!post) continue;
    orders.add(post.structure);
    assert.ok(["header-title-evidence-question", "title-evidence-question",
      "question-title-evidence"].includes(post.structure), `${type} ${post.structure}`);
    const text = formatBluesky(post);
    assert.ok(text.includes(post.title.split("\n")[0]), `${type} title present`);
    if (post.structure === "question-title-evidence") {
      assert.ok(text.startsWith(post.question), `${type} question first`);
    } else if (post.question) {
      assert.ok(text.trimEnd().endsWith(post.question), `${type} question last: ${text}`);
    }
    if (post.type === "news" || post.type === "top10") {
      assert.equal(post.structure, "header-title-evidence-question");
    }
  }
  assert.equal(orders.size, 3, `all three orders used: ${[...orders]}`);
});

test("panel 8.07: top10 full titles + entities counted toward franchise cap", () => {
  const many = { ...ctx, items: Array.from({ length: 12 }, (_, k) =>
    item(k + 1, 95 - k, 100000 - k * 1000, ["Action"], { title: { english: `Long Named Show ${k + 1} Season 2` } })) };
  const top = buildPost("top10", many, new Date("2026-12-30T12:00:00Z"), 0);
  assert.ok(top.title.includes("1 Long Name"), top.title);
  assert.ok(/10 Long Name.*Season 2/.test(top.title), top.title);
  assert.ok(!top.title.includes("|") && !/\b(JJK|TYBW)\b/.test(top.title), "no pipes or abbreviations");
  assert.equal(top.entities.length, 10, "every top10 mention counts");
  assert.ok([...formatBluesky(top)].length <= 300);
});

test("panel 8.07: gem skeletons distinct across items, no repeated phrases", () => {
  const gemCtx = { ...ctx, items: Array.from({ length: 6 }, (_, k) =>
    item(30 + k, 85 - (k % 3), 15000 + k * 3000, ["Drama", "Psychological"],
      { title: { english: `Quiet Gem ${k}` }, season: "WINTER", seasonYear: 2026 })) };
  const seen = new Set();
  for (let cycle = 0; cycle < 6; cycle++) {
    const post = buildPost("hidden-gem", { ...gemCtx, recentEntities: [...seen] },
      new Date("2026-12-30T12:00:00Z"), cycle);
    seen.add(...post.entities);
    assert.ok(!post.summary.includes("Tonight:"), post.summary);
  }
  assert.ok(seen.size >= 4, "gems rotate entities");
});

test("panel 8.3: gem once a week, fallbacks distinct, no pointing-hand furniture", () => {
  const gemCtx = { ...ctx, items: Array.from({ length: 8 }, (_, k) =>
    item(40 + k, 85, 15000 + k * 2000, ["Drama"], { title: { english: `Gem Show ${k}` } })) };
  const second = buildPost("hidden-gem", { ...gemCtx, recentTypes: ["hidden-gem"] },
    new Date("2026-12-30T12:00:00Z"), 0);
  assert.notEqual(second.type, "hidden-gem");
  assert.equal(second.calendarType, "hidden-gem");
  for (const type of TYPES) {
    const post = buildPost(type, ctx, new Date("2026-12-30T12:00:00Z"), 0);
    if (post?.question) assert.ok(!post.question.includes("👇"), `${type} question furniture`);
  }
});

test("panel 8.3: trending floor 70+ and honest delta", () => {
  const weak = { ...ctx, items: [item(1, 69, 90000), item(2, 78, 60000)] };
  weak.items[0].trending = 999; weak.items[1].trending = 100;
  const post = buildPost("trending", weak, new Date("2026-12-30T12:00:00Z"), 0);
  assert.ok(post.title.includes("Show 2"), post.title);
  assert.ok(!/snapshot|invented|collecting|trending score/i.test(post.summary), `no trending jargon: ${post.summary}`);
  assert.ok(/^[A-Z]/.test(post.summary), `premise capitalised: ${post.summary}`);
  const withPrev = buildPost("trending", { ...weak, prevItems: [{ ...weak.items[1], popularity: 55000, trending: 80 }] },
    new Date("2026-12-30T12:00:00Z"), 0);
  assert.ok(withPrev.summary.includes("55,000 → 60,000 (+5,000)"), withPrev.summary);
});

test("panel 8.3: concrete premise, hard franchise cap", () => {
  const cold = buildPost("start-cold", { ...ctx, items: [
    item(1, 90, 100000, ["Action", "Fantasy"], { title: { english: "Re:ZERO" }, season: "SPRING", seasonYear: 2026 })] },
    new Date("2026-12-30T12:00:00Z"), 0);
  assert.ok(cold.summary.includes("Time-loop fantasy"), cold.summary);
  assert.ok(!/quiet damage|warmth with|feelings with/.test(cold.summary), "no poetry premise");
  const arcs = loadArcFacts();
  const capped = buildPost("roulette", { ...ctx, arcs,
    recentEntities: ["one-piece", "one-piece", "naruto", "naruto", "bleach", "bleach",
      "dragon-ball", "dragon-ball", "fairy-tail", "fairy-tail", "detective-conan", "detective-conan",
      "naruto", "one-piece"], recentImages: [] }, new Date("2026-12-30T12:00:00Z"), 0);
  assert.ok(capped, "slot still fills via distinct fallback or uncapped arc");
});

test("panel 8.23: entity/question match, own-data fallbacks, curated premises", () => {
  // Leader language only for actual #1 picks.
  for (let cycle = 0; cycle < 8; cycle++) {
    const best = buildPost("best-rated", ctx, new Date("2026-12-30T12:00:00Z"), cycle);
    if (best && !best.title.startsWith("#1 ")) assert.ok(!/leader|Top of/.test(best.hook), best.hook);
    const fav = buildPost("most-favourited", ctx, new Date("2026-12-30T12:00:00Z"), cycle);
    if (fav && !fav.title.includes("10,000")) assert.ok(!/Most favourited|Favourite leader/.test(fav.hook), fav.hook);
    const oshi = buildPost("oshi", ctx, new Date("2026-12-30T12:00:00Z"), cycle);
    if (oshi) assert.ok(!oshi.question.includes("criminally low"), "top-ranked oshi is not criminally low");
  }
  // Fallbacks spend unused distinct families, never stack filler/court.
  const own = ["most-favourited", "trending", "start-cold", "archive-era", "fav-vs-score", "genre-clash"];
  const staleNews = buildPost("news", { ...ctx, news: [{ ...ctx.news[0], publishedAt: "2026-12-20T00:00:00Z" }] },
    new Date("2026-12-30T12:00:00Z"), 0);
  assert.ok(own.includes(staleNews.type), `news fallback distinct family: ${staleNews.type}`);
  const countdown = buildPost("countdown", ctx, new Date("2026-12-30T12:00:00Z"), 0);
  assert.ok(own.includes(countdown.type), `countdown fallback distinct family: ${countdown.type}`);
  // Curated premise for unknown titles, not genre boilerplate.
  const niche = buildPost("start-cold", { ...ctx, items: [
    item(1, 87, 56061, ["Drama", "Slice of Life"], { title: { english: "Journal with Witch" }, season: "WINTER", seasonYear: 2026 })] },
    new Date("2026-12-30T12:00:00Z"), 0);
  assert.ok(niche.summary.includes("novelist and her orphaned niece"), niche.summary);
  const witch = buildPost("start-cold", { ...ctx, items: [
    item(1, 85, 247733, ["Adventure", "Fantasy"], { title: { english: "Witch Hat Atelier" } })] },
    new Date("2026-12-30T12:00:00Z"), 0);
  assert.ok(witch.summary.includes("apprenticed to a witch"), witch.summary);
});

test("panel 6.93: sim21 filler cap 4, court cap 1, distinct fallbacks", () => {
  const real = loadContext();
  const simCtx = { ...real, recentTypes: [], recentEntities: [...(real.recentEntities ?? [])],
    recentPosts: [...(real.recentPosts ?? [])], lastHeadlineEntities: [...(real.lastHeadlineEntities ?? [])],
    recentImages: [...(real.recentImages ?? [])], publishedNews: { posted: { ...(real.publishedNews.posted ?? {}) } } };
  const types = []; const posts = [];
  for (let d = 0; d < 7; d++) for (let slot = 0; slot < 3; slot++) {
    const day = new Date(Date.UTC(2026, 11, 30 + d, 12));
    const { type, cycle } = rotationFor(day, slot);
    const post = buildPost(type, simCtx, day, cycle);
    assert.ok(post, `${type} builds in sim`);
    types.push(post.type); posts.push(post);
    simCtx.recentEntities.push(...(post.mentions ?? post.entities ?? []));
    simCtx.recentPosts.push({ mentions: post.mentions ?? [], headlineEntities: post.headlineEntities ?? [], type: post.type, image: post.image });
    simCtx.lastHeadlineEntities = post.headlineEntities ?? [];
    simCtx.recentTypes.push(post.type);
    if (post.image) simCtx.recentImages.push(post.image);
    if (post.type === "news") simCtx.publishedNews.posted[post.id.replace(/^news:/, "")] = { simulated: true };
    assert.ok([...formatBluesky(post)].length <= 300, `${post.type} fits Bluesky`);
  }
  assert.equal(types.length, 21);
  assert.ok(types.filter((t) => FILLER_FAMILY.includes(t)).length <= 4,
    `filler family cap: ${types.join(",")}`);
  assert.ok(types.filter((t) => t === "court").length <= 1, `court cap: ${types.join(",")}`);
  assert.ok(new Set(types).size >= 19, `distinct families: ${new Set(types).size}`);
  for (const post of posts) {
    if (post.type === "filler-shame" && !/One Piece|Bleach/.test(post.title)) {
      assert.ok(!/G-8 stays|Bount goes/.test(post.summary), `shame closer relevant: ${post.summary}`);
    }
    if (post.type === "court") assert.ok(/Monogatari|Gundam UC|Steins;Gate/.test(post.title), post.title);
  }
  const top10 = posts.find((x) => x.type === "top10");
  assert.ok(top10 && top10.title.includes("1 Re:ZERO Season 4") && top10.title.includes("2 Black Clover Season 2")
    && top10.title.includes("6 Journal with Witch") && top10.title.includes("10 Oshi no Ko Season 3"), top10?.title);
  assert.ok(!/\bS[2-9]\b/.test(top10.title), `exact season names, no S-abbreviation: ${top10.title}`);
  assert.ok(formatBluesky(top10).includes("aniwatchorder.cc/charts/2026"), formatBluesky(top10));
  assert.ok(!formatXPack(top10)[0].includes("aniwatchorder.cc"), "X main link-free");
  const take = posts.find((x) => x.type === "hot-take");
  if (take?.title.includes("backlog")) assert.ok(/\d+%/.test(take.summary) && !take.summary.includes("gems unnamed"), take.summary);
  for (let i = 1; i < posts.length; i++) {
    assert.ok(!posts[i].headlineEntities.some((e) => posts[i - 1].headlineEntities.includes(e)),
      `adjacent headline cooldown at ${i}: ${posts[i - 1].title} -> ${posts[i].title}`);
  }
  const mentionCounts = new Map();
  for (const post of posts) for (const e of new Set(post.mentions)) {
    mentionCounts.set(e, (mentionCounts.get(e) ?? 0) + 1);
  }
  assert.ok([...mentionCounts.values()].every((n) => n <= 2),
    `max-2 headline/mention cap: ${[...mentionCounts].filter(([, n]) => n > 2)}`);
  const debate = posts.find((x) => x.type === "debate");
  assert.ok(debate && /\d/.test(debate.summary) && debate.image.includes("view=filler-shame&slug="), debate?.title);
  const studio = posts.find((x) => x.type === "studio-wars");
  assert.ok(!/avg over|sampled|Metric:|Tracking =/.test(studio.summary), studio.summary);
  assert.ok(studio.title.split(" vs ").every((n) => formatBluesky(studio).includes(n)), "both studios survive formatter");
});

test("panel: adjacent cooldown, chart-reserve cap incl fallbacks, debate own-data", () => {
  const date = new Date("2026-12-30T12:00:00Z");
  // Adjacent: last headline Show 1 cannot headline the next post.
  const adjacent = buildPost("best-rated", { ...ctx, lastHeadlineEntities: ["show-1"],
    recentPosts: [{ mentions: ["show-1"], headlineEntities: ["show-1"] }] }, date, 0);
  assert.ok(!adjacent.headlineEntities.includes("show-1"), adjacent.title);
  // Chart reserve: Show 1 is in the Top 10, so one prior mention is
  // already the max a fallback may spend (chart appearance is #2).
  const reserved = buildPost("genre-clash", { ...ctx,
    recentPosts: [{ mentions: ["show-1"], headlineEntities: ["other"] }] }, date, 0);
  assert.ok(!reserved.mentions.includes("show-1"), reserved.title);
  // Hard cap incl. chart: two prior mentions block a third anywhere.
  const capped = buildPost("most-favourited", { ...ctx,
    recentPosts: [{ mentions: ["show-1"], headlineEntities: ["a"] },
      { mentions: ["show-1"], headlineEntities: ["b"] }] }, date, 0);
  assert.ok(!capped.mentions.includes("show-1"), capped.title);
  // Debate: own mapped numbers + matched Hall card, never generic.
  for (let cycle = 0; cycle < 4; cycle++) {
    const debate = buildPost("debate", ctx, date, cycle);
    assert.equal(debate.type, "debate");
    assert.ok(/\d/.test(debate.title) && /\d/.test(debate.summary), debate.title);
    assert.ok(debate.image.includes("view=filler-shame&slug="), debate.image);
    assert.ok(!/sub or dub|seasonal hype/i.test(debate.title), debate.title);
  }
  // Captions: no source date, no metric definitions, any format.
  for (const type of TYPES) {
    const post = buildPost(type, { ...ctx, snapshotDate: "2026-12-26" }, date, 0);
    if (!post) continue;
    const caption = formatBluesky(post);
    assert.ok(!caption.includes("26 Dec"), `${type} source date in caption: ${caption}`);
    assert.ok(!/Tracking =|Metric:|avg over|sampled|favourite marks|recent-activity score/.test(caption),
      `${type} metric definition in caption: ${caption}`);
    assert.equal(post.sourceLine, null, `${type} sourceLine off caption`);
  }
});

test("panel 8.37: big news under 7d posts, small stale news falls back", () => {
  const big = { id: "big", title: "Big Show Anime Gets Final Season", summary: "Announced after the finale",
    url: "https://example.com/big", source: "Anime News Network", category: "renewal",
    publishedAt: "2026-12-26T12:00:00Z", franchiseSlug: "big-show", image: "https://example.com/o.jpg" };
  const post = buildPost("news", { ...ctx, news: [big] }, new Date("2026-12-31T12:00:00Z"), 0);
  assert.equal(post.type, "news", "5-day-old final season still posts");
  const small = { ...big, id: "small", category: "other", franchiseSlug: null,
    title: "Small Show Gets a Poster", summary: "A poster exists" };
  const fb = buildPost("news", { ...ctx, news: [small] }, new Date("2026-12-31T12:00:00Z"), 0);
  assert.notEqual(fb.type, "news", "5-day-old small news falls back");
  const ancient = buildPost("news", { ...ctx, news: [big] }, new Date("2027-01-04T12:00:00Z"), 0);
  assert.notEqual(ancient.type, "news", "big news over 7d falls back");
});

test("panel 8.37: studio n, genre-clash full titles + premise, top10 scores", () => {
  const studio = buildPost("studio-wars", ctx, new Date("2026-12-30T12:00:00Z"), 0);
  assert.ok(studio.summary.includes("(n=25 titles)"), studio.summary);
  const clashCtx = { ...ctx, items: [
    item(1, 90, 100000, ["Action"], { title: { english: "Love Unseen Beneath the Clear Night Sky" } }),
    item(2, 88, 90000, ["Romance"], { title: { english: "The Ramparts of Ice Season 2" } })] };
  const clash = buildPost("genre-clash", clashCtx, new Date("2026-12-30T12:00:00Z"), 0);
  assert.ok(clash.title.includes("Love Unseen Beneath the Clear Night Sky"), clash.title);
  assert.ok(clash.summary.includes("blind girl"), clash.summary);
  assert.ok(clash.summary.includes("Shy students"), clash.summary);
  const many = { ...ctx, items: Array.from({ length: 12 }, (_, k) =>
    item(k + 1, 95 - k, 100000 - k * 1000, ["Action"], { title: { english: `Long Named Show ${k + 1} Season 2` } })) };
  const top = buildPost("top10", many, new Date("2026-12-30T12:00:00Z"), 0);
  assert.ok(top.title.includes("95%") && top.title.includes("86%"), top.title);
  assert.ok([...formatBluesky(top)].length <= 300);
});
