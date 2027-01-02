import { test } from "node:test";
import assert from "node:assert/strict";
import { airingHeading, formatCountdown, visibleAiring } from "../src/lib/airing.ts";

const T = 1_800_000_000; // fixed mocked now (unix seconds)
const entry = (id, episode, airingAt) => ({ anilistId: id, title: `Show ${id}`, episode, airingAt });

test("countdown updates as mocked now advances, null after airing", () => {
  const airingAt = T + 2 * 86400 + 4 * 3600;
  assert.equal(formatCountdown(airingAt, T), "2d 4h");
  assert.equal(formatCountdown(airingAt, T + 86400), "1d 4h");
  assert.equal(formatCountdown(airingAt, airingAt - 5 * 3600 - 12 * 60), "5h 12m");
  assert.equal(formatCountdown(airingAt, airingAt - 42 * 60), "42m");
  assert.equal(formatCountdown(airingAt, airingAt), null);
  assert.equal(formatCountdown(airingAt, airingAt + 3600), null);
});

test("past episodes drop off and backfill from extras", () => {
  const entries = [entry(1, 1, T + 3600), entry(2, 5, T + 7200), entry(3, 1, T + 10800)];
  assert.deepEqual(visibleAiring(entries, T, 2).map((e) => e.anilistId), [1, 2]);
  // Mocked clock passes ep 1's airing: it drops, #3 backfills.
  assert.deepEqual(visibleAiring(entries, T + 3601, 2).map((e) => e.anilistId), [2, 3]);
  assert.deepEqual(visibleAiring(entries, T + 20000, 2), []);
});

test("heading: all premieres vs mixed next episodes", () => {
  assert.equal(airingHeading([entry(1, 1, T), entry(2, 1, T)]), "Premiering soon");
  assert.equal(airingHeading([entry(1, 1, T), entry(2, 13, T)]), "Airing next");
  assert.equal(airingHeading([]), "Airing next");
});
