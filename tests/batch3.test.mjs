import { test } from "node:test";
import assert from "node:assert/strict";
import {
  applyEpisodeProgress,
  buildUpsertPayload,
  cloudIsNewer,
  createDebouncedSaver,
  mergeProgress,
  parseTimestamp,
} from "../src/lib/progress-sync.ts";
import {
  foldIcsLine,
  generateWatchCalendarIcs,
  validateCustomSchedule,
} from "../src/lib/calendar-generator.ts";
import {
  arcMapToInnerOrder,
  expandArc,
  tierForArcImportance,
} from "../src/lib/anime/arc-inner-order.ts";
import {
  buildFillerLabel,
  isJikanTruncated,
} from "../src/lib/anime/jikan-labels.ts";
import { onePieceArcMap } from "../src/data/arc-maps/one-piece.ts";
import { detectiveConanArcMap } from "../src/data/arc-maps/detective-conan.ts";
import { shippudenArcMap } from "../src/data/arc-maps/naruto-shippuden.ts";

// --- Progress merge / hydrate / updateProgress ---

const franchise = (overrides = {}) => ({
  franchiseId: "fate",
  entries: {},
  startedAt: "2026-01-01T00:00:00.000Z",
  lastUpdated: "2026-01-01T00:00:00.000Z",
  totalWatched: 0,
  totalEpisodes: 24,
  ...overrides,
});

test("merge: recent un-watch is not resurrected by stale higher count", () => {
  const local = {
    fate: franchise({
      lastUpdated: "2026-12-18T10:00:00.000Z",
      entries: {
        e1: { watched: false, episodesWatched: 0, maxEpisodes: 24, updatedAt: "2026-12-18T10:00:00.000Z" },
      },
    }),
  };
  const remote = {
    fate: franchise({
      lastUpdated: "2026-12-01T10:00:00.000Z",
      entries: {
        e1: { watched: true, episodesWatched: 24, maxEpisodes: 24, rating: 9, updatedAt: "2026-12-01T10:00:00.000Z" },
      },
    }),
  };
  const merged = mergeProgress(local, remote);
  assert.equal(merged.fate.entries.e1.episodesWatched, 0);
  assert.equal(merged.fate.entries.e1.watched, false);
  // Rating from the losing side is preserved.
  assert.equal(merged.fate.entries.e1.rating, 9);
});

test("merge: invalid timestamps never produce NaN lastUpdated", () => {
  const merged = mergeProgress(
    { fate: franchise({ lastUpdated: "not-a-date" }) },
    { fate: franchise({ lastUpdated: "" }) }
  );
  assert.ok(Number.isFinite(Date.parse(merged.fate.lastUpdated)));
  assert.equal(parseTimestamp("garbage"), null);
  assert.equal(parseTimestamp(undefined), null);
});

test("updateProgress helper preserves rating and notes", () => {
  const existing = {
    watched: false,
    episodesWatched: 3,
    maxEpisodes: 24,
    rating: 8,
    notes: "watch with Sam",
  };
  const next = applyEpisodeProgress(existing, 24, 24, "2026-12-18T00:00:00.000Z");
  assert.equal(next.watched, true);
  assert.equal(next.rating, 8);
  assert.equal(next.notes, "watch with Sam");
  assert.equal(next.updatedAt, "2026-12-18T00:00:00.000Z");
});

test("upsert payload includes id PK and user_id", () => {
  const payload = buildUpsertPayload("user-123", { fate: franchise() }, "2026-12-18T00:00:00.000Z");
  assert.deepEqual(Object.keys(payload).sort(), ["id", "progress_data", "updated_at", "user_id"]);
  assert.equal(payload.id, "user-123");
  assert.equal(payload.user_id, "user-123");
});

test("stale-tab guard: cloud newer than last known write triggers merge path", () => {
  assert.equal(cloudIsNewer("2026-12-18T12:00:00.000Z", Date.parse("2026-12-18T11:00:00.000Z")), true);
  assert.equal(cloudIsNewer("2026-12-18T10:00:00.000Z", Date.parse("2026-12-18T11:00:00.000Z")), false);
  assert.equal(cloudIsNewer(null, 0), false);
  assert.equal(cloudIsNewer("garbage", 0), false);
});

// --- Debounce user-switch safety (manual clock) ---

function fakeClock() {
  let nextId = 1;
  const timers = new Map();
  return {
    setTimeoutFn: (fn, _ms) => {
      const id = nextId++;
      timers.set(id, fn);
      return id;
    },
    clearTimeoutFn: (id) => timers.delete(id),
    tick: () => {
      const fns = [...timers.values()];
      timers.clear();
      for (const fn of fns) fn();
    },
  };
}

test("debounce: account switch cancels previous user's pending save", () => {
  const clock = fakeClock();
  const saves = [];
  const saver = createDebouncedSaver({
    delayMs: 900,
    save: (userId, data) => saves.push([userId, data]),
    setTimeoutFn: clock.setTimeoutFn,
    clearTimeoutFn: clock.clearTimeoutFn,
  });
  saver.schedule("user-a", { fate: "A progress" });
  saver.schedule("user-b", { fate: "B progress" });
  clock.tick();
  assert.deepEqual(saves, [["user-b", { fate: "B progress" }]]);
});

test("debounce: cancel on sign-out drops the pending save", () => {
  const clock = fakeClock();
  const saves = [];
  const saver = createDebouncedSaver({
    delayMs: 900,
    save: (userId, data) => saves.push([userId, data]),
    setTimeoutFn: clock.setTimeoutFn,
    clearTimeoutFn: clock.clearTimeoutFn,
  });
  saver.schedule("user-a", { fate: "A progress" });
  saver.cancel();
  clock.tick();
  assert.deepEqual(saves, []);
  assert.equal(saver.pendingUserId(), null);
});

// --- .ics guard, folding, UIDs ---

const day = (enabled, startTime = "19:00", endTime = "21:00") => ({ enabled, startTime, endTime });
const schedule = (overrides = {}) => ({
  enabled: true,
  monday: day(false),
  tuesday: day(false),
  wednesday: day(false),
  thursday: day(false),
  friday: day(false),
  saturday: day(false),
  sunday: day(false),
  ...overrides,
});

test("ics: all days disabled returns a clear error, never hangs", () => {
  assert.match(validateCustomSchedule(schedule(), [24]), /no enabled days/);
  assert.throws(
    () =>
      generateWatchCalendarIcs("Fate", [{ title: "Ep", episodeCount: 1, durationMinutes: 24 }], {
        startDate: "2026-12-20",
        episodesPerDay: 2,
        watchStartTime: "19:00",
        customSchedule: schedule(),
      }),
    /no enabled days/
  );
});

test("ics: window shorter than longest episode is rejected", () => {
  const sched = schedule({ monday: day(true, "19:00", "19:30") });
  assert.match(validateCustomSchedule(sched, [24, 90]), /too short/);
  const backwards = schedule({ monday: day(true, "21:00", "19:00") });
  assert.match(validateCustomSchedule(backwards, [24]), /ends before it starts/);
  assert.equal(validateCustomSchedule(schedule({ monday: day(true) }), [24]), null);
});

test("ics: folding respects 75 UTF-8 octets with multibyte titles", () => {
  const line = `SUMMARY:Watch: ${"進撃の巨人☆".repeat(20)}`;
  const folded = foldIcsLine(line);
  for (const physical of folded.split("\r\n")) {
    assert.ok(
      new TextEncoder().encode(physical).length <= 75,
      `line too long: ${new TextEncoder().encode(physical).length} octets`
    );
  }
  // Unfolding restores the original text exactly.
  assert.equal(folded.replace(/\r\n /g, ""), line);
});

test("ics: UIDs are unique per export", () => {
  const config = { startDate: "2026-12-20", episodesPerDay: 2, watchStartTime: "19:00" };
  const entries = [{ title: "Fate/stay night", episodeCount: 2, durationMinutes: 24 }];
  const uids = (ics) => [...ics.matchAll(/^UID:(.+)$/gm)].map((m) => m[1].trim());
  const first = uids(generateWatchCalendarIcs("Fate", entries, config));
  const second = uids(generateWatchCalendarIcs("Fate", entries, config));
  assert.equal(first.length, 2);
  assert.notDeepEqual(first, second);
});

// --- Arc expansion + filler tiering ---

test("arc expansion iterates all ranges, filler tier never essential", () => {
  const arc = {
    id: "mixed",
    name: "Interleaved Filler",
    order: 1,
    importance: "skippable",
    ranges: [
      { mediaId: 20, startEpisode: 26, endEpisode: 26 },
      { mediaId: 20, startEpisode: 97, endEpisode: 97 },
      { mediaId: 20, startEpisode: 101, endEpisode: 106 },
    ],
  };
  const expanded = expandArc(arc, 220);
  assert.equal(expanded.episodeCount, 8);
  assert.equal(expanded.episodeRange, "26, 97, 101-106");
  assert.equal(expanded.tier, "skip");
  assert.equal(tierForArcImportance("core"), "essential");
  assert.equal(tierForArcImportance("recommended"), "recommended");
});

test("arc maps convert to innerOrder for cap-busting long runners", () => {
  for (const [anilistId, map, minTotal] of [
    [21, onePieceArcMap, 1000],
    [235, detectiveConanArcMap, 1000],
    [1735, shippudenArcMap, 500],
  ]) {
    const inner = arcMapToInnerOrder(map, anilistId, minTotal);
    assert.ok(inner, `innerOrder for ${anilistId}`);
    assert.ok(inner.totalEpisodes >= minTotal - 50, `${anilistId} total ${inner.totalEpisodes}`);
    // Shippuden's map marks filler arcs; One Piece/Conan maps are saga maps
    // with no skippable arcs in current data (documented taxonomy gap).
    if (anilistId === 1735) assert.ok(inner.fillerEpisodes > 0);
    assert.equal(inner.truncated, undefined);
    assert.ok(inner.ranges.length > 3);
  }
});

// --- Jikan truncation disclosure ---

test("jikan truncation: cap + hasNext, or mid-fetch error, flags partial", () => {
  assert.equal(
    isJikanTruncated({ pagesFetched: 4, hasNextPage: true, hadError: false, episodesFetched: 400 }),
    true
  );
  assert.equal(
    isJikanTruncated({ pagesFetched: 2, hasNextPage: false, hadError: true, episodesFetched: 200 }),
    true
  );
  assert.equal(
    isJikanTruncated({ pagesFetched: 2, hasNextPage: false, hadError: false, episodesFetched: 150 }),
    false
  );
  const label = buildFillerLabel({ fillerEpisodes: 40, totalEpisodes: 400, truncated: true });
  assert.match(label, /first 400 episodes checked \(partial data/);
  assert.doesNotMatch(label, /out of 400/);
});
