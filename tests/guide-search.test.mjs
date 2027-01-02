import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveGuideSlug, searchDestination } from "../src/lib/guide-search.ts";

test("exact + alias queries open the guide directly", () => {
  assert.equal(resolveGuideSlug("Fate"), "fate-series");
  assert.equal(resolveGuideSlug("fate/stay night"), "fate-series");
  assert.equal(resolveGuideSlug("One Piece"), "one-piece");
  assert.equal(resolveGuideSlug("Steins;Gate"), "steins-gate");
  assert.equal(resolveGuideSlug("gundam"), "gundam-uc");
  assert.equal(resolveGuideSlug("AoT"), "attack-on-titan");
  assert.equal(searchDestination("Bleach"), "/watch-order/bleach");
});
test("unique contains matches, ambiguous/unknown fall back to results", () => {
  assert.equal(resolveGuideSlug("vinland"), "vinland-saga");
  assert.equal(resolveGuideSlug("xyzzy no such show"), null);
  assert.equal(searchDestination("frieren"), "/discover?q=frieren#deep-library");
  assert.equal(searchDestination(""), "/discover");
});
