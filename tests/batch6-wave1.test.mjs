import { test } from "node:test";
import assert from "node:assert/strict";
import { fanTake, isSensitiveNews, pickHero } from "../src/lib/news.ts";

const item = (title, category = "announcement", summary = "") => ({
  id: title, title, summary, url: "https://example.com", source: "ANN",
  publishedAt: "2026-12-27T00:00:00Z", category,
});

test("hero never leads with an obituary", () => {
  const death = item("Manga creator dies at 70");
  const season = item("Frieren Season 2 announced", "renewal");
  const { hero, rest } = pickHero([death, season]);
  assert.equal(hero.title, season.title);
  assert.equal(rest[0].title, death.title);
});

test("hero falls back when every story is sensitive", () => {
  const { hero, rest } = pickHero([item("Creator passes away")]);
  assert.ok(hero);
  assert.equal(rest.length, 0);
});

test("sensitive detection + fan takes", () => {
  assert.equal(isSensitiveNews(item("Voice actor hospitalized")), true);
  assert.equal(isSensitiveNews(item("New trailer drops", "trailer")), false);
  assert.match(fanTake(item("Season 3 confirmed", "renewal")), /Catch up/);
  assert.match(fanTake(item("Creator dies")), /Respect/);
});

import { pickHomepageNews, premiereDateFromNews } from "../src/lib/news.ts";

test("homepage news: non-sensitive lead, no same-franchise neighbours, fan takes vary", () => {
  const death = { ...item("Creator dies"), id: "a" };
  const op1 = { ...item("One Piece news one"), id: "b", franchiseSlug: "one-piece" };
  const op2 = { ...item("One Piece news two"), id: "c", franchiseSlug: "one-piece" };
  const fr = { ...item("Frieren news"), id: "d", franchiseSlug: "frieren" };
  const picked = pickHomepageNews([death, op1, op2, fr], 3);
  assert.equal(picked[0].id, "b");
  assert.notEqual(picked[1].franchiseSlug, picked[0].franchiseSlug);
  const takes = new Set(["1","2","3","4","5","6"].map((id) =>
    fanTake({ ...item("Season confirmed", "renewal"), id, franchiseSlug: "frieren" })));
  assert.ok(takes.size > 1);
  assert.ok([...takes].every((s) => s.includes("Frieren")));
});

test("premiere date from news uses stated date, never publishedAt", () => {
  const items = [{ ...item("Movie opens April 16, 2027", "trailer"), franchiseSlug: "detective-conan" }];
  assert.equal(premiereDateFromNews(items, "detective-conan").date, "2027-04-16");
  assert.equal(premiereDateFromNews(items, "one-piece"), null);
});
