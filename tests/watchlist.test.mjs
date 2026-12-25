import { test } from "node:test";
import assert from "node:assert/strict";
import {
  addToWatchlist,
  mergeWatchlist,
  packProgressData,
  removeFromWatchlist,
  setWatchlistStatus,
  unpackProgressData,
  visibleWatchlistItems,
} from "../src/lib/watchlist.ts";

const T1 = "2026-12-25T10:00:00.000Z";
const T2 = "2026-12-25T11:00:00.000Z";
const T3 = "2026-12-25T12:00:00.000Z";
const fate = { slug: "fate-series", anilistId: 10087, title: "Fate Series" };

test("add defaults to plan_to_watch with timestamps", () => {
  const map = addToWatchlist({}, fate, T1);
  assert.equal(map["fate-series"].status, "plan_to_watch");
  assert.equal(map["fate-series"].addedAt, T1);
  assert.equal(map["fate-series"].anilistId, 10087);
  assert.equal(visibleWatchlistItems(map).length, 1);
});

test("status change keeps addedAt, bumps updatedAt", () => {
  let map = addToWatchlist({}, fate, T1);
  map = setWatchlistStatus(map, "fate-series", "watching", T2);
  assert.equal(map["fate-series"].status, "watching");
  assert.equal(map["fate-series"].addedAt, T1);
  assert.equal(map["fate-series"].updatedAt, T2);
});

test("remove writes tombstone, item hidden", () => {
  let map = addToWatchlist({}, fate, T1);
  map = removeFromWatchlist(map, "fate-series", T2);
  assert.equal(map["fate-series"].deleted, true);
  assert.equal(visibleWatchlistItems(map).length, 0);
});

test("merge: newer tombstone beats stale live copy (no resurrection)", () => {
  const staleTab = addToWatchlist({}, fate, T1);
  let cloud = addToWatchlist({}, fate, T1);
  cloud = removeFromWatchlist(cloud, "fate-series", T2);
  const merged = mergeWatchlist(staleTab, cloud, Date.parse(T3));
  assert.equal(visibleWatchlistItems(merged).length, 0);
  // Reverse direction (stale cloud, local tombstone) also stays deleted.
  const merged2 = mergeWatchlist(cloud, staleTab, Date.parse(T3));
  assert.equal(visibleWatchlistItems(merged2).length, 0);
});

test("merge: newer re-add beats older tombstone", () => {
  let map = addToWatchlist({}, fate, T1);
  map = removeFromWatchlist(map, "fate-series", T2);
  const readded = addToWatchlist(map, fate, T3, "watching");
  const merged = mergeWatchlist(readded, map, Date.parse(T3));
  assert.equal(visibleWatchlistItems(merged).length, 1);
  assert.equal(merged["fate-series"].status, "watching");
});

test("guest-to-account sync: pack/unpack round-trip, reserved key isolated", () => {
  const guestWatchlist = addToWatchlist({}, fate, T1);
  const guestProgress = { fr_10087: { franchiseId: "fr_10087", entries: {} } };
  const blob = packProgressData(guestProgress, guestWatchlist);
  assert.ok(blob.__watchlist);
  const { progressMap, watchlist } = unpackProgressData(blob);
  assert.deepEqual(Object.keys(progressMap), ["fr_10087"]);
  assert.equal(watchlist["fate-series"].title, "Fate Series");
  // Merging guest watchlist into empty account keeps the item.
  const merged = mergeWatchlist(watchlist, {}, Date.parse(T2));
  assert.equal(visibleWatchlistItems(merged).length, 1);
});

test("unpack drops malformed watchlist entries and reserved keys", () => {
  const { progressMap, watchlist } = unpackProgressData({
    fr_1: { entries: {} },
    __watchlist: { v: 1, items: { bad: { title: 42 }, "fate-series": { slug: "x", title: "Fate", status: "watching", addedAt: T1, updatedAt: T2 } } },
    __other: { junk: true },
  });
  assert.deepEqual(Object.keys(progressMap), ["fr_1"]);
  assert.deepEqual(Object.keys(watchlist), ["fate-series"]);
  assert.equal(watchlist["fate-series"].slug, "fate-series");
});

test("old tombstones prune after 90 days", () => {
  let map = addToWatchlist({}, fate, T1);
  map = removeFromWatchlist(map, "fate-series", T2);
  const later = Date.parse(T2) + 91 * 24 * 60 * 60 * 1000;
  const merged = mergeWatchlist(map, {}, later);
  assert.equal(merged["fate-series"], undefined);
});
