// One-time year archive backfill: AniList top 50 by popularity for each
// year 2010-2025 -> data/archive/<year>.json. Runs in GitHub Actions ($0);
// AniList GraphQL 403s from the Muse VM. Static forever after: past years
// barely move, so this is workflow_dispatch only, no cron.
// Skips years already on disk unless --force. Fail-soft per year: one bad
// year logs and continues, completed years stay written.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";

const FIRST_YEAR = 2010;
const LAST_YEAR = 2025;
const force = process.argv.includes("--force");

const query = `
  query Archive($start: FuzzyDateInt, $end: FuzzyDateInt) {
    Page(page: 1, perPage: 50) {
      media(type: ANIME, isAdult: false, sort: POPULARITY_DESC,
            startDate_greater: $start, startDate_lesser: $end) {
        id averageScore meanScore popularity favourites trending
        title { english romaji }
        format status episodes duration season seasonYear genres
        coverImage { large color }
        nextAiringEpisode { airingAt episode }
        relations { edges { relationType node { id format seasonYear } } }
      }
    }
  }`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchYear(year) {
  const start = (year - 1) * 10000 + 1231; // exclusive bound, same as daily snapshot
  const end = (year + 1) * 10000;
  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ query, variables: { start, end } }),
      signal: AbortSignal.timeout(20000),
    });
    if (res.status === 429) {
      const wait = Math.min(60, Number(res.headers.get("retry-after")) || 10);
      console.log(`429 rate limited, waiting ${wait}s (attempt ${attempt}/3)`);
      await sleep(wait * 1000);
      continue;
    }
    if (!res.ok) throw new Error(`AniList HTTP ${res.status} (archive ${year})`);
    const json = await res.json();
    if (json.errors) throw new Error(JSON.stringify(json.errors));
    return json.data.Page.media ?? [];
  }
  throw new Error("AniList rate limit persisted after 3 attempts");
}

mkdirSync("data/archive", { recursive: true });
const date = new Date().toISOString().slice(0, 10);
let written = 0;
let skipped = 0;
let failed = 0;
for (let year = FIRST_YEAR; year <= LAST_YEAR; year++) {
  const path = `data/archive/${year}.json`;
  if (existsSync(path) && !force) {
    console.log(`Skip ${path} (exists, use --force to refetch)`);
    skipped++;
    continue;
  }
  try {
    const items = await fetchYear(year);
    if (items.length < 20) throw new Error(`Suspicious archive ${year}: only ${items.length} items`);
    writeFileSync(path, JSON.stringify({ date, year, count: items.length, source: "anilist-archive", items }, null, 1));
    console.log(`Wrote ${path} (${items.length} items)`);
    written++;
  } catch (error) {
    console.error(`Archive ${year} failed, continuing: ${error.message}`);
    failed++;
  }
  await sleep(1500); // polite pacing, 16 requests total
}
console.log(`Archive done: ${written} written, ${skipped} skipped, ${failed} failed`);
