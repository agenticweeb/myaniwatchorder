import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildYearChart,
  isNonSequel,
  parseChartView,
  parseChartYear,
  rankRisers,
  rankTopRated,
} from "../src/lib/charts/year-chart.ts";

const item = (id, score, popularity, extra = {}) => ({
  id,
  averageScore: score,
  popularity,
  favourites: 100,
  title: { english: `Show ${id}` },
  format: "TV",
  relations: { edges: [] },
  ...extra,
});

test("top rated applies popularity floor and score order", () => {
  const ranked = rankTopRated([
    item(1, 99, 100), // tiny sample, floored out
    item(2, 88, 50000),
    item(3, 91, 20000),
  ]);
  assert.deepEqual(ranked.map((r) => r.anilistId), [3, 2]);
  assert.equal(ranked[0].rank, 1);
});

test("non-sequel filter drops prequels and specials", () => {
  assert.equal(isNonSequel(item(1, 90, 99999)), true);
  assert.equal(
    isNonSequel(
      item(2, 90, 99999, {
        relations: { edges: [{ relationType: "PREQUEL", node: { id: 9 } }] },
      })
    ),
    false
  );
  assert.equal(isNonSequel(item(3, 90, 99999, { format: "SPECIAL" })), false);
  assert.equal(isNonSequel(item(4, 90, 99999, { format: "MUSIC" })), false);
  // Sequel edge alone still counts as standalone entry point
  assert.equal(
    isNonSequel(
      item(5, 90, 99999, {
        relations: { edges: [{ relationType: "SEQUEL", node: { id: 9 } }] },
      })
    ),
    true
  );
});

test("risers under 7 snapshots shows honest unlock notice", () => {
  const snaps = [
    { date: "2026-12-26", year: 2026, items: [item(1, 80, 50000)] },
    { date: "2026-12-27", year: 2026, items: [item(1, 82, 51000)] },
  ];
  const { entries, notice } = rankRisers(snaps, "2026-12-27");
  assert.equal(entries.length, 0);
  assert.match(notice, /Collecting 7-day baseline — unlocks 2027-01-02/);
  assert.match(notice, /2\/7 snapshots/);
});

test("risers with zero snapshots unlocks today + 7", () => {
  const { notice } = rankRisers([], "2026-12-26");
  assert.match(notice, /unlocks 2027-01-02/);
  assert.match(notice, /0\/7/);
});

test("riser math diffs latest vs 7 days earlier", () => {
  const snaps = [];
  for (let d = 20; d <= 27; d++) {
    snaps.push({
      date: `2026-12-${d}`,
      year: 2026,
      items: [
        item(1, d === 20 ? 80 : 85, 50000 + d * 100),
        item(2, d === 20 ? 90 : 88, 60000),
        item(3, 95, 100), // floored out
      ],
    });
  }
  const { entries, notice } = rankRisers(snaps, "2026-12-27");
  assert.equal(notice, null);
  assert.equal(entries[0].anilistId, 1);
  assert.equal(entries[0].scoreDelta, 5);
  assert.equal(entries[1].anilistId, 2);
  assert.equal(entries[1].scoreDelta, -2);
});

test("invalid params rejected", () => {
  assert.equal(parseChartYear("2026"), 2026);
  assert.equal(parseChartYear("1999"), null);
  assert.equal(parseChartYear("2101"), null);
  assert.equal(parseChartYear("abcd"), null);
  assert.equal(parseChartYear("202"), null);
  assert.equal(parseChartYear(null), null);
  assert.equal(parseChartView("top-rated"), "top-rated");
  assert.equal(parseChartView("risers"), "risers");
  assert.equal(parseChartView("bogus"), null);
  assert.equal(parseChartView(null), null);
});

test("buildYearChart wires all four views from latest snapshot", () => {
  const chart = buildYearChart(
    2026,
    [{ date: "2026-12-26", year: 2026, items: [item(1, 90, 50000), item(2, 85, 90000)] }],
    "snapshot",
    "2026-12-26"
  );
  assert.equal(chart.views.topRated[0].anilistId, 1);
  assert.equal(chart.views.mostPopular[0].anilistId, 2);
  assert.equal(chart.views.nonSequel.length, 2);
  assert.equal(chart.views.risers.length, 0);
  assert.match(chart.risersNotice, /Collecting 7-day baseline/);
  assert.equal(chart.snapshotDate, "2026-12-26");
});
