// Monthly AniList character popularity snapshot. Runs in GitHub Actions ($0).
// AniList GraphQL 403s from the Muse VM, so this never runs locally.
// Writes data/characters.json (top 100 by favourites). Fail-soft: on any
// fetch error it logs and exits 0 WITHOUT touching existing data, so a
// bad run can never wipe a good snapshot or commit fabricated rows.
import { writeFileSync } from "node:fs";

const query = `
  query Characters($page: Int) {
    Page(page: $page, perPage: 50) {
      pageInfo { hasNextPage }
      characters(sort: FAVOURITES_DESC) {
        id
        name { full }
        image { large }
        favourites
        media(perPage: 1, sort: POPULARITY_DESC, type: ANIME) {
          nodes { title { english romaji } }
        }
      }
    }
  }`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchPage(page) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ query, variables: { page } }),
      signal: AbortSignal.timeout(20000),
    });
    if (res.status === 429) {
      const wait = Math.min(60, Number(res.headers.get("retry-after")) || 10);
      console.log(`429 rate limited, waiting ${wait}s (attempt ${attempt}/3)`);
      await sleep(wait * 1000);
      continue;
    }
    if (!res.ok) throw new Error(`AniList HTTP ${res.status} (characters p${page})`);
    const json = await res.json();
    if (json.errors) throw new Error(JSON.stringify(json.errors));
    return json.data.Page;
  }
  throw new Error("AniList rate limit persisted after 3 attempts");
}

try {
  const items = [];
  for (let page = 1; page <= 2; page++) {
    const data = await fetchPage(page);
    for (const c of data.characters ?? []) {
      const media = c.media?.nodes?.[0];
      items.push({
        id: c.id,
        name: c.name?.full ?? "Unknown",
        image: c.image?.large ?? "",
        favourites: c.favourites ?? 0,
        mediaTitle: media?.title?.english || media?.title?.romaji || "",
      });
    }
    if (!data.pageInfo?.hasNextPage) break;
    await sleep(1500); // polite: AniList allows ~90 req/min, we use 2
  }
  if (items.length < 50) throw new Error(`Suspicious character snapshot: only ${items.length} items`);
  const payload = {
    generatedAt: new Date().toISOString(),
    source: "anilist",
    count: items.length,
    items,
  };
  writeFileSync("data/characters.json", JSON.stringify(payload, null, 1));
  console.log(`Wrote data/characters.json (${items.length} characters)`);
} catch (error) {
  console.error(`snapshot-characters failed, existing data preserved: ${error.message}`);
  process.exit(0); // fail-soft: never break the workflow or the data
}
