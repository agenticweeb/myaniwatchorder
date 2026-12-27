import { test } from "node:test";
import assert from "node:assert/strict";
import {
  bingeVerdict,
  buildArcShame,
  buildTimeCost,
  buildWorthWatchingFiller,
  fillerShameSlug,
} from "../src/lib/charts/filler-shame.ts";
import { isoWeek, pollForWeek, POLL_QUESTIONS } from "../src/lib/poll.ts";

test("arc shame: longest blocks first, honest labels", () => {
  const rows = buildArcShame();
  assert.equal(rows.length, 10);
  for (let i = 1; i < rows.length; i++) assert.ok(rows[i - 1].eps >= rows[i].eps);
  // Shippuden war-era mapped block is the longest in our maps.
  assert.equal(rows[0].franchiseName, "Naruto: Shippuden");
  assert.ok(rows[0].eps > 82); // beats Naruto post-Sasuke block
  const naruto = rows.find((r) => r.arcName.includes("Post-Sasuke"));
  assert.equal(naruto.eps, 82);
  // Conan filler is scattered episodes: no block row, never faked.
  assert.ok(!rows.some((r) => r.franchiseName === "Detective Conan"));
  // No "(filler)" suffix leaks into display names.
  assert.ok(rows.every((r) => !/\(filler/i.test(r.arcName)));
});

test("worth-watching filler: only what maps recommend (G-8)", () => {
  const rows = buildWorthWatchingFiller();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].franchiseName, "One Piece");
  assert.match(rows[0].arcName, /G-8/);
  assert.equal(rows[0].eps, 11);
  assert.equal(rows[0].verified, true);
});

test("time cost: shortest path math + verdict tiers", () => {
  const rows = buildTimeCost();
  for (let i = 1; i < rows.length; i++)
    assert.ok(rows[i - 1].shortestHours <= rows[i].shortestHours);
  const op = rows.find((r) => r.franchiseName === "One Piece");
  assert.equal(op.shortestEps, 1155 - 83);
  assert.equal(op.verdict, "Lifestyle choice");
  const conan = rows.find((r) => r.franchiseName === "Detective Conan");
  assert.equal(conan.shortestEps, 1225 - 584);
  assert.equal(bingeVerdict(20), "Weekend binge");
  assert.equal(bingeVerdict(20.1), "One-month project");
  assert.equal(bingeVerdict(50), "One-month project");
  assert.equal(bingeVerdict(100), "A season of your life");
  assert.equal(bingeVerdict(100.1), "Lifestyle choice");
});

test("share slug: filler-list slug preferred", () => {
  const rows = buildTimeCost();
  const op = rows.find((r) => r.franchiseName === "One Piece");
  assert.equal(fillerShameSlug(op), "one-piece");
});

test("poll rotation deterministic, honest storage key", () => {
  const a = pollForWeek(new Date("2026-12-27T12:00:00Z"));
  const b = pollForWeek(new Date("2026-12-27T23:00:00Z"));
  assert.equal(a.poll.id, b.poll.id);
  assert.match(a.storageKey, /^poll-\d{4}-W\d+-/);
  assert.ok(POLL_QUESTIONS.every((q) => q.options.length >= 2));
  // ISO week sanity: 2026-12-27 is week 52.
  assert.deepEqual(isoWeek(new Date("2026-12-27T12:00:00Z")), { year: 2026, week: 52 });
});
