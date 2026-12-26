import test from "node:test";
import assert from "node:assert/strict";
import { extractImage, matchFranchise, parseRss, dedupeNews } from "../scripts/fetch-news.mjs";
import { formatDiscord, formatXPack } from "../scripts/publish-news.mjs";

test("extractImage: media thumbnail url attr + element text + enclosure", () => {
  assert.equal(extractImage('<media:thumbnail url="https://a.storyblok.com/x.jpeg"/>'), "https://a.storyblok.com/x.jpeg");
  assert.equal(extractImage("<media:thumbnail>https://cdn.myanimelist.net/y.jpeg</media:thumbnail>"), "https://cdn.myanimelist.net/y.jpeg");
  assert.equal(extractImage('<enclosure url="https://e.com/z.png" type="image/png"/>'), "https://e.com/z.png");
  assert.equal(extractImage("<title>none</title>"), null);
});
test("matchFranchise: headline match, longest wins, no false short match", () => {
  const fr = [{ slug: "bleach", name: "Bleach" }, { slug: "fate-series", name: "Fate Series" }, { slug: "one-piece", name: "One Piece" }];
  assert.equal(matchFranchise("Bleach: Thousand-Year Blood War returns", fr), "bleach");
  assert.equal(matchFranchise("Fate/strange Fake gets new trailer", fr), "fate-series");
  assert.equal(matchFranchise("One Piece episode 1200 announced", fr), "one-piece");
});
test("parseRss carries image + franchise; dedupe merges image from duplicate", () => {
  const xml = `<rss><channel><item><title>Bleach final season announced</title><link>https://a.example/1</link><description>d</description><pubDate>Sat, 26 Dec 2026 10:00:00 GMT</pubDate></item></channel></rss>`;
  const xml2 = `<rss><channel><item><title>Bleach final season announced today</title><link>https://b.example/2</link><description>d</description><pubDate>Sat, 26 Dec 2026 11:00:00 GMT</pubDate><media:thumbnail>https://cdn.myanimelist.net/b.jpeg</media:thumbnail></item></channel></rss>`;
  const fr = [{ slug: "bleach", name: "Bleach" }];
  const items = dedupeNews([...parseRss(xml, "ANN", fr), ...parseRss(xml2, "MAL", fr)]);
  assert.equal(items.length, 1);
  assert.equal(items[0].image, "https://cdn.myanimelist.net/b.jpeg");
  assert.equal(items[0].franchiseSlug, "bleach");
});
test("publish payloads carry media", () => {
  const item = { title: "Bleach returns", summary: "s", url: "https://a.example/1", source: "ANN",
    publishedAt: "2026-12-26T10:00:00.000Z", category: "renewal", image: "https://cdn.myanimelist.net/b.jpeg" };
  assert.equal(formatDiscord(item).embeds[0].image.url, item.image);
  assert.match(formatXPack(item)[1], /Attach image: https:\/\/cdn\.myanimelist\.net/);
  const noImg = { ...item, image: null };
  assert.equal(formatDiscord(noImg).embeds[0].image, undefined);
});
