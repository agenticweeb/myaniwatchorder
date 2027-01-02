import { test } from "node:test";
import assert from "node:assert/strict";
import { airingHeading, formatCountdown, visibleAiring } from "../src/lib/airing.ts";
import { isHomepageHeadline, pickHomepageNews } from "../src/lib/news.ts";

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

const item = (title, category = "announcement") => ({
  id: title, title, summary: "", url: "https://example.com", source: "ANN",
  publishedAt: "2027-01-02T00:00:00Z", category,
});

test("homepage headlines: release/trailer/season in, everything else out", () => {
  const inTitles = [
    item("Mushoku Tensei Season 3 Part 2 Airs in July 2027", "trailer"),
    item("Laid-Back Camp Season 4 Anime Premieres on April 1, 2027", "other"),
    item("Frieren Season 3 Confirmed", "renewal"),
    item("Witch Hat Atelier Gets Anime Adaptation"),
    item("Chainsaw Man Movie Trailer Revealed", "trailer"),
  ];
  const outTitles = [
    item("Voice Actress Lynn Announces Marriage"),
    item("The Quintessential Quintuplets Announces New Game for 2027"),
    item("Disney+ 2027 Korean Slate Includes Live-Action Series of 3 Webtoons", "other"),
    item("Everyone's Darling Has a Secret Anime Reveals Key Visual, Second Ending Theme Song", "trailer"),
    item("ROUNDUP: Ram into 2027 with Over 100 Anime New Year's Visuals", "other"),
    item("One Piece Film Breaks Box Office Record", "record"),
    item("Frieren Season 3 Delayed to 2028", "delay"),
    item("Manga Creator Dies at 70", "other"),
  ];
  for (const i of inTitles) assert.equal(isHomepageHeadline(i), true, i.title);
  for (const i of outTitles) assert.equal(isHomepageHeadline(i), false, i.title);
  const picked = pickHomepageNews([...outTitles, ...inTitles], 3);
  assert.equal(picked.length, 3);
  assert.ok(picked.every(isHomepageHeadline));
});
