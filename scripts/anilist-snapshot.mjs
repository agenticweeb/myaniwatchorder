// Daily AniList snapshot for Biggest Risers. Runs in GitHub Actions ($0).
// Writes data/anilist-snapshots/<year>/YYYY-MM-DD.json (top 200 by popularity).
import { mkdirSync, writeFileSync } from "node:fs";

const now = new Date();
const currentYear = now.getUTCFullYear();
const month = now.getUTCMonth(); // 0 = Jan, 11 = Dec
const years =
  month === 11 ? [currentYear, currentYear + 1] :
  month === 0 ? [currentYear - 1, currentYear] :
  [currentYear];

const query = `
  query Snapshot($page: Int, $start: FuzzyDateInt, $end: FuzzyDateInt) {
    Page(page: $page, perPage: 50) {
      pageInfo { hasNextPage }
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

async function fetchYear(year) {
  const items = [];
  const start = (year - 1) * 10000 + 1231; // exclusive bound -> includes Jan 1 & year-only dates
  const end = (year + 1) * 10000;          // exclusive bound -> includes Dec 31
  for (let page = 1; page <= 4; page++) {
    const res = await fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ query, variables: { page, start, end } }),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw new Error(`AniList HTTP ${res.status} (${year} p${page})`);
    const json = await res.json();
    if (json.errors) throw new Error(JSON.stringify(json.errors));
    items.push(...json.data.Page.media);
    if (!json.data.Page.pageInfo.hasNextPage) break;
    await new Promise((r) => setTimeout(r, 1200));
  }
  return items;
}

const date = now.toISOString().slice(0, 10);
for (const year of years) {
  const items = await fetchYear(year);
  if (year <= currentYear && items.length < 50) {
    throw new Error(`Suspicious ${year} snapshot: only ${items.length} items`);
  }
  const dir = `data/anilist-snapshots/${year}`;
  mkdirSync(dir, { recursive: true });
  const path = `${dir}/${date}.json`;
  writeFileSync(path, JSON.stringify({ date, year, count: items.length, items }, null, 1));
  console.log(`Wrote ${path} (${items.length} items)`);
}
