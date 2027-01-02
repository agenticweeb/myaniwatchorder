import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildFillerShameTable,
  computeFillerShame,
} from "../src/lib/charts/filler-shame.ts";
import {
  buildYearChart,
  entriesForView,
  parseChartView,
  percentileRank,
  rankHiddenGems,
  rankMostFavourited,
  rankTrending,
} from "../src/lib/charts/year-chart.ts";
import {
  buildPack,
  isoWeek,
  loadSnapshot,
  pickDebate,
} from "../scripts/debate-pack.mjs";

const arc = (importance, startEpisode, endEpisode, mediaId = 1) => ({
  id: `${importance}-${startEpisode}`,
  name: importance,
  order: startEpisode,
  importance,
  ranges: [{ mediaId, startEpisode, endEpisode }],
});

test("filler math: overlap dedupe, recommended separate, Infinity tail capped", () => {
  const row = computeFillerShame({
    rootAnilistId: 999999,
    franchiseName: "Fixture",
    primaryMediaIds: [1],
    version: 1,
    updatedAt: "2026-12-27",
    fillerVerifiedThrough: 100,
    arcs: [
      arc("core", 1, 60),
      arc("skippable", 61, 70), // 10 skippable
      arc("recommended", 71, 75), // 5 recommended, never shame
      arc("core", 76, Infinity), // airing tail, clipped at 100
    ],
    // Overlaps skippable 65-70 and adds 80-84: union filler = 10 + 5 = 15
    fillerRanges: [
      { mediaId: 1, startEpisode: 65, endEpisode: 70 },
      { mediaId: 1, startEpisode: 80, endEpisode: 84 },
    ],
  });
  assert.equal(row.totalEps, 100);
  assert.equal(row.fillerEps, 15);
  assert.equal(row.recommendedEps, 5);
  assert.equal(row.fillerPct, 15);
  assert.equal(row.hoursSaved, 6); // 15 * 24 / 60
  assert.equal(row.verified, true);
  assert.equal(row.verifiedThrough, 100);
  assert.equal(row.fillerListSlug, null);
});

test("hours saved floors to 1 decimal, never rounds up", () => {
  const row = computeFillerShame({
    rootAnilistId: 999998,
    franchiseName: "Fixture 2",
    primaryMediaIds: [1],
    version: 1,
    updatedAt: "2026-12-27",
    arcs: [arc("core", 1, 10), arc("skippable", 11, 13)], // 3 eps = 1.2h
  });
  assert.equal(row.hoursSaved, 1.2);
  assert.equal(row.verified, false);
});

test("real registry: verified anchors, sort order, zero-filler split", () => {
  const { ranked, zeroFillerUnverified } = buildFillerShameTable();
  const byName = new Map(ranked.map((r) => [r.franchiseName, r]));

  const conan = byName.get("Detective Conan");
  assert.equal(conan.fillerEps, 584);
  assert.equal(conan.totalEps, 1225);
  assert.equal(conan.fillerPct, 47.7);
  assert.equal(conan.verified, true);
  assert.equal(conan.fillerListSlug, "detective-conan");

  const op = byName.get("One Piece");
  assert.equal(op.fillerEps, 83); // skippable only
  assert.equal(op.recommendedEps, 11); // G-8
  assert.equal(op.fillerEps + op.recommendedEps, 94); // verified filler total
  assert.equal(op.totalEps, 1168);
  assert.equal(op.verified, true);

  assert.equal(ranked[0].franchiseName, "Detective Conan");
  for (let i = 1; i < ranked.length; i++) {
    assert.ok(ranked[i - 1].fillerPct >= ranked[i].fillerPct, "sorted by fillerPct desc");
  }
  assert.ok(ranked.every((r) => r.fillerEps > 0 && r.fillerListSlug));

  const zeroNames = zeroFillerUnverified.map((r) => r.franchiseName);
  for (const name of ["Dragon Ball", "Dragon Ball GT", "Gintama"]) {
    assert.ok(zeroNames.includes(name), `${name} in unverified zero-filler section`);
  }
  assert.ok(zeroFillerUnverified.every((r) => !r.verified && r.fillerEps === 0));
});

const item = (id, score, popularity, extra = {}) => ({
  id,
  averageScore: score,
  popularity,
  favourites: 0,
  trending: 0,
  title: { english: `Show ${id}` },
  format: "TV",
  relations: { edges: [] },
  ...extra,
});

test("most-favourited and trending rank by their own fields", () => {
  const items = [
    item(1, 90, 90000, { favourites: 100, trending: 5 }),
    item(2, 80, 10000, { favourites: 900, trending: 1 }),
    item(3, 85, 50000, { favourites: 500, trending: 50 }),
    item(4, 95, 99000, { favourites: 0, trending: 0 }),
  ];
  assert.deepEqual(rankMostFavourited(items).map((r) => r.anilistId), [2, 3, 1]);
  assert.deepEqual(rankTrending(items).map((r) => r.anilistId), [3, 1, 2]);
  assert.equal(rankMostFavourited(items)[0].favourites, 900);
  assert.equal(rankTrending(items)[0].trending, 50);
});

test("hidden gems: divergence orders loved-but-ignored first", () => {
  const items = [
    item(1, 95, 2000), // high score, tiny audience -> top gem
    item(2, 95, 200000), // same score, huge audience -> low divergence
    item(3, 80, 2000),
    item(4, 74, 2000), // below score floor
    item(5, 99, 500), // below popularity floor
    item(6, 76, 100000),
  ];
  const gems = rankHiddenGems(items);
  // Divergences: #1 +50, #3 +12.5, #2 -12.5, #6 -50
  assert.deepEqual(gems.map((g) => g.anilistId), [1, 3, 2, 6]);
  assert.equal(gems[0].divergence, 50);
  assert.ok(gems[0].divergence > gems[1].divergence);
  assert.ok(gems.every((g) => g.score >= 75 && g.popularity >= 1000));
  // Percentile sanity: median of 4 distinct values sits at 37.5/62.5
  assert.equal(percentileRank([10, 20, 30, 40], 20), 37.5);
  assert.equal(percentileRank([], 20), 0);
});

test("new views parse and wire through buildYearChart/entriesForView", () => {
  for (const view of ["most-favourited", "trending", "hidden-gems"]) {
    assert.equal(parseChartView(view), view);
  }
  assert.equal(parseChartView("studios"), null); // no such data, no such view
  const chart = buildYearChart(
    2026,
    [
      {
        date: "2026-12-26",
        year: 2026,
        items: [
          item(1, 90, 50000, { favourites: 10, trending: 1 }),
          item(2, 85, 90000, { favourites: 99, trending: 9 }),
        ],
      },
    ],
    "snapshot",
    "2026-12-26"
  );
  assert.equal(entriesForView(chart, "most-favourited")[0].anilistId, 2);
  assert.equal(entriesForView(chart, "trending")[0].anilistId, 2);
  assert.ok(entriesForView(chart, "hidden-gems").length > 0);
  // Existing views intact
  assert.equal(entriesForView(chart, "top-rated")[0].anilistId, 1);
  assert.equal(entriesForView(chart, "most-popular")[0].anilistId, 2);
});

test("debate rotation is deterministic and respects channel limits", () => {
  const snapshot = loadSnapshot(2026);
  const a = pickDebate(30, { year: 2026, snapshot });
  const b = pickDebate(30, { year: 2026, snapshot });
  assert.equal(a.id, b.id);
  assert.notEqual(
    pickDebate(30, { year: 2026, snapshot }).id,
    pickDebate(31, { year: 2026, snapshot }).id
  );
  assert.equal(isoWeek(new Date("2026-12-27T00:00:00Z")), 52);

  for (let week = 1; week <= 52; week++) {
    const pack = buildPack(pickDebate(week, { year: 2026, snapshot }));
    assert.ok([...pack.bluesky].length <= 300, `week ${week} bluesky ${[...pack.bluesky].length}`);
    assert.equal(pack.xPack.length, 2);
    assert.ok([...pack.xPack[0]].length <= 280, `week ${week} x ${[...pack.xPack[0]].length}`);
    assert.ok(pack.xPack[1].includes(pack.link));
    assert.ok(pack.telegramHtml.includes("<b>") && pack.telegramHtml.includes(pack.link));
    assert.equal(pack.discordEmbed.url, pack.link);
    assert.ok(pack.altText.length > 0);
  }
  // No snapshot: filler templates only, still valid pack, no invented chart numbers
  const noSnap = buildPack(pickDebate(3, { year: 2026, snapshot: null }));
  assert.ok([...noSnap.bluesky].length <= 300);
});
