import { test } from "node:test";
import assert from "node:assert/strict";
import { VIBE_CHIPS, deriveLibraryShelves } from "../src/lib/discover-hub.ts";

const mk = (id, extra = {}) => ({ anilistId: id, title: `T${id}`, score: 70 + (id % 25), popularity: id * 1000, trending: id * 7, format: id % 5 === 0 ? "MOVIE" : "TV", genres: ["Action"], ...extra });
const pool = Array.from({ length: 80 }, (_, i) => mk(i + 1));
const classics = Array.from({ length: 30 }, (_, i) => mk(1000 + i));

test("vibe chips carry real prompts", () => {
  assert.ok(VIBE_CHIPS.length >= 6);
  for (const c of VIBE_CHIPS) assert.ok(c.prompt.length > 15 && c.label.length > 3);
});
test("library shelves: named, deduped, movie shelf movies only", () => {
  const shelves = deriveLibraryShelves(pool, classics, new Date("2026-12-27T00:00:00Z"));
  assert.deepEqual(shelves.map((s) => s.id), ["trending", "gems", "gateway", "movie-night", "classics"]);
  const ids = shelves.flatMap((s) => s.entries.map((e) => e.anilistId));
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(shelves.find((s) => s.id === "movie-night").entries.every((e) => e.format === "MOVIE"));
});
test("shelves rotate daily, stable same day", () => {
  const a = deriveLibraryShelves(pool, classics, new Date("2026-12-27T00:00:00Z"));
  const a2 = deriveLibraryShelves(pool, classics, new Date("2026-12-27T12:00:00Z"));
  const b = deriveLibraryShelves(pool, classics, new Date("2026-12-28T00:00:00Z"));
  assert.deepEqual(a.map((s) => s.entries.map((e) => e.anilistId)), a2.map((s) => s.entries.map((e) => e.anilistId)));
  assert.notDeepEqual(a[0].entries.map((e) => e.anilistId), b[0].entries.map((e) => e.anilistId));
});
test("empty pool yields no empty shelves", () => {
  assert.deepEqual(deriveLibraryShelves([], [], new Date()), []);
});
