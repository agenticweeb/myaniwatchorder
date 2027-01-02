import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildShareUrl,
  computeTimeSavedReceipt,
  decodeShareState,
  encodeShareState,
  parseShareParam,
} from "../src/lib/share/share-state.ts";
import {
  resolveFranchiseSlug,
  resolveWatchOrderUrl,
} from "../src/lib/discord-links.ts";
import {
  clusterReachablePaths,
  fillerLinksForFranchise,
  relatedFranchiseLinks,
  siblingFillerLinks,
  sitemapPaths,
  watchOrderLinkForFiller,
} from "../src/lib/seo/internal-links.ts";
import { arcMapToInnerOrder } from "../src/lib/anime/arc-inner-order.ts";
import { onePieceArcMap } from "../src/data/arc-maps/one-piece.ts";
import { detectiveConanArcMap } from "../src/data/arc-maps/detective-conan.ts";

// --- Share-code URL round-trip ---

test("share state round-trips path mode + progress", () => {
  const state = {
    v: 1,
    pathId: "path_chronological",
    watched: { ani_10087: 25, ani_356: 12, ani_999: 0 },
  };
  const code = encodeShareState(state);
  assert.match(code, /^[A-Za-z0-9_-]+$/);
  const decoded = decodeShareState(code);
  assert.equal(decoded.pathId, "path_chronological");
  assert.deepEqual(decoded.watched, { ani_10087: 25, ani_356: 12 });
});

test("share URL carries the code and parses back", () => {
  const url = buildShareUrl("https://aniwatchorder.cc/watch-order/fate-series", {
    v: 1,
    pathId: "path_optimal",
    watched: { ani_1: 3 },
  });
  assert.ok(url.startsWith("https://aniwatchorder.cc/watch-order/fate-series?s="));
  const parsed = parseShareParam(new URL(url).search);
  assert.equal(parsed.pathId, "path_optimal");
  assert.equal(parsed.watched.ani_1, 3);
});

test("malformed share codes are ignored, never crash", () => {
  for (const bad of [
    null,
    undefined,
    "",
    "!!!not-base64!!!",
    "a".repeat(9000),
    Buffer.from(JSON.stringify({ v: 2, w: [] })).toString("base64url"),
    Buffer.from(JSON.stringify({ v: 1, w: [["x", -5]] })).toString("base64url"),
    Buffer.from(JSON.stringify({ v: 1, w: "nope" })).toString("base64url"),
    Buffer.from("not json at all").toString("base64url"),
  ]) {
    assert.equal(decodeShareState(bad), null, `expected null for ${String(bad).slice(0, 30)}`);
  }
  assert.equal(parseShareParam("?s=%"), null);
  assert.equal(parseShareParam(""), null);
});

// --- Time-Saved Receipt math ---

test("receipt math: canon kept vs filler hours skipped", () => {
  const receipt = computeTimeSavedReceipt([
    { episodeCount: 25, durationMinutes: 24, tier: "essential" },
    { episodeCount: 12, durationMinutes: 24, tier: "recommended" },
    { episodeCount: 10, durationMinutes: 24, tier: "skip" },
    { episodeCount: 1, durationMinutes: 120, tier: "skip", isFiller: true },
    { episodeCount: 5, tier: "optional" }, // assumed 24m
  ]);
  assert.equal(receipt.canonEpisodes, 42);
  assert.equal(receipt.skippedEpisodes, 11);
  assert.equal(receipt.skippedMinutes, 10 * 24 + 120);
  assert.equal(receipt.savedHours, 6);
  assert.equal(receipt.assumedDurationEntries, 1);
});

test("receipt never rounds saved hours up", () => {
  const receipt = computeTimeSavedReceipt([
    { episodeCount: 3, durationMinutes: 24, tier: "skip" }, // 72m = 1.2h
  ]);
  assert.equal(receipt.savedHours, 1.2);
  const empty = computeTimeSavedReceipt([]);
  assert.equal(empty.skippedEpisodes, 0);
  assert.equal(empty.savedHours, 0);
});

// --- Discord SEO slug resolution ---

test("discord links prefer /watch-order/[slug] on id or exact name match", () => {
  assert.equal(resolveFranchiseSlug({ anilistId: 21 }), "one-piece");
  assert.equal(resolveFranchiseSlug({ title: "One Piece" }), "one-piece");
  assert.equal(resolveFranchiseSlug({ title: "Steins;Gate" }), "steins-gate");
  assert.equal(
    resolveWatchOrderUrl({ title: "Naruto", anilistId: 20 }),
    "https://aniwatchorder.cc/watch-order/naruto"
  );
});

test("discord links fall back to search only for non-slug titles", () => {
  assert.equal(resolveFranchiseSlug({ title: "Some Obscure OVA" }), null);
  assert.equal(
    resolveWatchOrderUrl({ title: "Some Obscure OVA" }),
    "https://aniwatchorder.cc/?q=Some%20Obscure%20OVA"
  );
  // Partial names must not hijack a guide link.
  assert.equal(resolveFranchiseSlug({ title: "Naruto Shippuden" }), null);
});

// --- Internal links: zero orphaned sitemap URLs ---

test("every sitemap path is reachable from a server-rendered cluster", () => {
  const sitemap = sitemapPaths("winter-2027", "fall-2026");
  const reachable = clusterReachablePaths("winter-2027", "fall-2026");
  const orphans = sitemap.filter((path) => !reachable.has(path));
  assert.deepEqual(orphans, []);
});

test("franchise <-> filler cross-links resolve both ways", () => {
  const narutoFillers = fillerLinksForFranchise("naruto").map((l) => l.href);
  assert.ok(narutoFillers.includes("/filler-list/naruto"));
  assert.ok(narutoFillers.includes("/filler-list/naruto-shippuden"));
  assert.equal(
    watchOrderLinkForFiller("naruto-shippuden")?.href,
    "/watch-order/naruto"
  );
  assert.ok(
    siblingFillerLinks("naruto").some((l) => l.href === "/filler-list/naruto-shippuden")
  );
  const related = relatedFranchiseLinks("fate-series", 6);
  assert.equal(related.length, 6);
  assert.ok(related.every((l) => l.href.startsWith("/watch-order/")));
  assert.ok(!related.some((l) => l.href === "/watch-order/fate-series"));
});

// --- One Piece / Conan filler data ---

test("one piece arc map flags verified filler, G-8 recommended", () => {
  const inner = arcMapToInnerOrder(onePieceArcMap, 21, 1180);
  assert.equal(inner.fillerEpisodes, 83); // 94 AFL filler - 11 G-8 kept
  assert.equal(inner.totalEpisodes, 1168);
  const g8 = onePieceArcMap.arcs.find((a) => a.name.startsWith("G-8"));
  assert.equal(g8.importance, "recommended");
  assert.equal(onePieceArcMap.fillerVerifiedThrough, 1168);
  assert.equal(onePieceArcMap.airedThrough, 1180);
  // Counts base on 1,168 checked: 83 skippable = 7.1%, 94 filler = 8.0%,
  // 1,085 core + recommended; 1,169-1,180 unchecked, outside every count.
  assert.equal(Math.round((83 / 1168) * 1000) / 10, 7.1);
  assert.equal(Math.round((94 / 1168) * 1000) / 10, 8.0);
  assert.equal(1168 - 83, 1085);
  const unchecked = onePieceArcMap.arcs.filter((x) => x.importance === "unverified");
  assert.deepEqual(unchecked.flatMap((x) => x.ranges.map((r) => [r.startEpisode, r.endEpisode])), [[1169, 1180]]);
});

test("conan fillerRanges subtract scattered filler from era arcs", () => {
  const inner = arcMapToInnerOrder(detectiveConanArcMap, 235, 1225);
  assert.equal(inner.fillerEpisodes, 584);
  assert.equal(inner.canonEpisodes, 1225 - 584);
  assert.equal(detectiveConanArcMap.fillerVerifiedThrough, 1225);
  assert.ok(inner.skipEpisodes.includes(6));
  assert.ok(inner.watchEpisodes.includes(1));
});
