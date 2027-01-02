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
  assert.match(fanTake({ ...item("Frieren Season 3 confirmed", "renewal"), franchiseSlug: "frieren" }), /Frieren/);
  assert.match(fanTake(item("Creator dies")), /Respect/);
});

import { pickHomepageNews, premiereDateFromNews } from "../src/lib/news.ts";

test("homepage news: non-sensitive lead, no same-franchise neighbours, fan takes vary", () => {
  const death = { ...item("Creator dies"), id: "a" };
  const op1 = { ...item("One Piece Season 2 Trailer Revealed", "trailer"), id: "b", franchiseSlug: "one-piece" };
  const op2 = { ...item("One Piece Season 2 Premieres in April", "trailer"), id: "c", franchiseSlug: "one-piece" };
  const fr = { ...item("Frieren Season 3 Confirmed", "renewal"), id: "d", franchiseSlug: "frieren" };
  const picked = pickHomepageNews([death, op1, op2, fr], 3);
  assert.equal(picked[0].id, "d"); // renewal outranks trailer; death excluded
  assert.notEqual(picked[1].franchiseSlug, picked[0].franchiseSlug);
  const takes = new Set(["1","2","3","4","5","6"].map((id) =>
    fanTake({ ...item("Frieren Season 3 confirmed", "renewal"), id, franchiseSlug: "frieren" })));
  assert.ok(takes.size > 1);
  assert.ok([...takes].every((s) => s.includes("Frieren")));
});

test("premiere date from news uses stated date, never publishedAt", () => {
  const items = [{ ...item("Movie opens April 16, 2027", "trailer"), franchiseSlug: "detective-conan" }];
  assert.equal(premiereDateFromNews(items, "detective-conan").date, "2027-04-16");
  assert.equal(premiereDateFromNews(items, "one-piece"), null);
});

test("fanTake gate: live mismatched captions are now null", () => {
  // Headlines that shipped wrong captions live 2027-01-02.
  const bad = [
    item("Voice Actress Lynn Announces Marriage", "announcement"),
    item("Laid-Back Camp Season 4's Updated Visual Unveils April 1 Debut", "announcement"),
    item("'Jack-of-All-Trades, Party of None' Anime's 2nd Season Debuts in January", "trailer", "A teaser was shared."),
    item("Everyone's Darling Has a Secret Anime Reveals Key Visual, Second Ending Theme Song", "trailer"),
    item("The Quintessential Quintuplets Announces New Game for 2027", "announcement"),
    item("ROUNDUP: Ram into 2027 with Over 100 Anime New Year's Visuals", "other"),
    item("Mobile Suit Gundam Battle Operation 2 Game Ends Service in May", "other"),
    item("K MANGA Reports Data Breach Affecting Users", "other"),
    item("Comiket 109 Draws 410,000 Attendees", "other"),
  ];
  for (const b of bad) assert.equal(fanTake(b), null, b.title);
});

test("fanTake gate: evidenced claim + verbatim subject earns a take", () => {
  const colon = fanTake(item("Mushoku Tensei: Season 3 Trailer Revealed", "trailer"));
  assert.ok(colon && colon.includes("Mushoku Tensei"), colon);
  const slug = fanTake({ ...item("Frieren Season 3 Confirmed", "renewal"), franchiseSlug: "frieren" });
  assert.ok(slug && slug.includes("Frieren"), slug);
  // Hyphenated subject is never decapitated: no slug/colon -> null,
  // with slug the full name must appear verbatim in the title.
  assert.equal(fanTake(item("Laid-Back Camp Season 4 Trailer Revealed", "trailer")), null);
  const hyphen = fanTake({ ...item("Laid-Back Camp Season 4 Trailer Revealed", "trailer"), franchiseSlug: "laid-back-camp" });
  assert.ok(hyphen && hyphen.includes("Laid Back Camp"), hyphen);
  const adapt = fanTake({ ...item("Witch Hat Atelier Gets Anime Adaptation", "announcement"), franchiseSlug: "witch-hat-atelier" });
  assert.ok(adapt && adapt.includes("Witch Hat Atelier"), adapt);
  assert.ok(fanTake({ ...item("Frieren Season 3 Delayed to October", "delay"), franchiseSlug: "frieren" }));
  assert.ok(fanTake({ ...item("Frieren Breaks Sales Record", "record"), franchiseSlug: "frieren" }));
});

test("fanTake gate: weak evidence, other, and untrustworthy subjects are null", () => {
  // "other" never earns a take, even with a matched slug.
  assert.equal(fanTake({ ...item("Frieren Event Announced", "other"), franchiseSlug: "frieren" }), null);
  // Bare "announces" and key-visual-only are not title evidence.
  assert.equal(fanTake({ ...item("Frieren Announces New Project", "announcement"), franchiseSlug: "frieren" }), null);
  assert.equal(fanTake({ ...item("Frieren Season 3 Key Visual Revealed", "trailer"), franchiseSlug: "frieren" }), null);
  // Slug subject must appear verbatim in the title (alias mismatch -> null).
  assert.equal(fanTake({ ...item("Case Closed Season 2 Trailer Revealed", "trailer"), franchiseSlug: "detective-conan" }), null);
  // All-caps generic prefix and dangling-quote prefix are not subjects.
  assert.equal(fanTake(item("UPDATE: Frieren Season 3 Trailer Revealed", "trailer")), null);
  assert.equal(fanTake(item("'Frieren: Season 3 Trailer Revealed", "trailer")), null);
  // No subject at all.
  assert.equal(fanTake(item("Season 3 confirmed", "renewal")), null);
  // Sensitive keeps the safe line regardless of category/blocklist.
  assert.equal(fanTake(item("Creator dies at 70", "other")), "Respect where it is due.");
});
