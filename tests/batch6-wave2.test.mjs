import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { computeCatchUpDeadline, daysUntil } from "../src/lib/catchup.ts";
import { barPercent } from "../src/lib/charts/people-charts.ts";

test("catch-up deadline: easy pace", () => {
  const r = computeCatchUpDeadline({ totalEpisodes: 24, watchedEpisodes: 12, daysLeft: 14 });
  assert.equal(r.epsToWatch, 12);
  assert.equal(r.hours, 4.8);
  assert.equal(r.verdict, "easy");
});

test("catch-up deadline: filler skip changes the verdict", () => {
  const withFiller = computeCatchUpDeadline({
    totalEpisodes: 220, fillerEpisodes: 90, skipFiller: false, daysLeft: 30,
  });
  const skipped = computeCatchUpDeadline({
    totalEpisodes: 220, fillerEpisodes: 90, skipFiller: true, daysLeft: 30,
  });
  assert.equal(withFiller.epsToWatch, 220);
  assert.equal(skipped.epsToWatch, 130);
  assert.equal(skipped.fillerSkipped, 90);
  assert.ok(skipped.hoursPerDay < withFiller.hoursPerDay);
});

test("catch-up deadline: brutal, impossible, done, no-deadline", () => {
  assert.equal(
    computeCatchUpDeadline({ totalEpisodes: 500, daysLeft: 40 }).verdict,
    "brutal",
  );
  assert.equal(
    computeCatchUpDeadline({ totalEpisodes: 1155, daysLeft: 14 }).verdict,
    "impossible",
  );
  assert.equal(
    computeCatchUpDeadline({ totalEpisodes: 100, daysLeft: 0 }).verdict,
    "impossible",
  );
  const done = computeCatchUpDeadline({ totalEpisodes: 12, watchedEpisodes: 12, daysLeft: 3 });
  assert.equal(done.verdict, "done");
  assert.equal(done.epsToWatch, 0);
  const noDate = computeCatchUpDeadline({ totalEpisodes: 48 });
  assert.equal(noDate.verdict, "no-deadline");
  assert.equal(noDate.hours, 19.2);
  assert.equal(noDate.hoursPerDay, null);
});

test("catch-up deadline: garbage input never goes negative", () => {
  const r = computeCatchUpDeadline({
    totalEpisodes: 10, watchedEpisodes: 999, fillerEpisodes: 999, skipFiller: true, daysLeft: 5,
  });
  assert.equal(r.epsRemaining, 0);
  assert.equal(r.verdict, "done");
});

test("daysUntil parses date inputs", () => {
  const now = new Date(2026, 11, 27);
  assert.equal(daysUntil("2027-01-01", now), 5);
  assert.equal(daysUntil("2026-12-27", now), 0);
  assert.equal(daysUntil("not-a-date", now), null);
});

test("barPercent is leader-relative and safe", () => {
  assert.equal(barPercent(50, 100), 50);
  assert.equal(barPercent(100, 100), 100);
  assert.equal(barPercent(10, 0), 0);
  assert.equal(barPercent(0, 100), 0);
});

test("people JSON is honest: collecting seed OR real snapshot rows", () => {
  for (const file of ["data/characters.json", "data/studios.json"]) {
    const parsed = JSON.parse(readFileSync(file, "utf8"));
    assert.equal(parsed.count, parsed.items.length, file);
    if (parsed.count === 0) assert.equal(parsed.generatedAt, null, file);
    else assert.ok(parsed.generatedAt && parsed.source === "anilist", file);
  }
});

test("snapshot scripts carry the Wave 2 queries and fail-soft guards", () => {
  const chars = readFileSync("scripts/snapshot-characters.mjs", "utf8");
  assert.match(chars, /characters\(sort: FAVOURITES_DESC\)/);
  assert.match(chars, /existing data preserved/);
  const studios = readFileSync("scripts/snapshot-studios.mjs", "utf8");
  assert.match(studios, /studios\(sort: FAVOURITES_DESC\)/);
  assert.match(studios, /isMain: true/);
  const archive = readFileSync("scripts/snapshot-archive.mjs", "utf8");
  assert.match(archive, /FIRST_YEAR = 2010/);
  assert.match(archive, /LAST_YEAR = 2025/);
  const daily = readFileSync("scripts/anilist-snapshot.mjs", "utf8");
  assert.match(daily, /nextAiringEpisode \{ airingAt episode \}/);
});
