// Monthly AniList Studio Wars snapshot. Runs in GitHub Actions ($0).
// AniList GraphQL 403s from the Muse VM, so this never runs locally.
// Writes data/studios.json: top 50 studios by favourites, each with the
// average score of its top-scored main-studio titles (sampled, labelled).
// Fail-soft: on error, logs and exits 0 WITHOUT touching existing data.
import { writeFileSync } from "node:fs";

const query = `
  query Studios($page: Int) {
    Page(page: $page, perPage: 50) {
      pageInfo { hasNextPage }
      studios(sort: FAVOURITES_DESC) {
        id
        name
        favourites
        media(perPage: 25, sort: SCORE_DESC, isMain: true) {
          nodes {
            id averageScore popularity
            title { english romaji }
            coverImage { large }
          }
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
    if (!res.ok) throw new Error(`AniList HTTP ${res.status} (studios p${page})`);
    const json = await res.json();
    if (json.errors) throw new Error(JSON.stringify(json.errors));
    return json.data.Page;
  }
  throw new Error("AniList rate limit persisted after 3 attempts");
}

try {
  const data = await fetchPage(1);
  const items = (data.studios ?? []).map((s) => {
    const media = (s.media?.nodes ?? []).filter((m) => m.averageScore != null);
    const avgScore = media.length
      ? Math.round((media.reduce((sum, m) => sum + m.averageScore, 0) / media.length) * 10) / 10
      : null;
    const top = media[0];
    return {
      id: s.id,
      name: s.name ?? "Unknown studio",
      favourites: s.favourites ?? 0,
      avgScore,
      sampledTitles: media.length,
      topTitle: top?.title?.english || top?.title?.romaji || "",
      topCover: top?.coverImage?.large ?? "",
    };
  });
  if (items.length < 20) throw new Error(`Suspicious studio snapshot: only ${items.length} items`);
  const payload = {
    generatedAt: new Date().toISOString(),
    source: "anilist",
    count: items.length,
    items,
  };
  writeFileSync("data/studios.json", JSON.stringify(payload, null, 1));
  console.log(`Wrote data/studios.json (${items.length} studios)`);
} catch (error) {
  console.error(`snapshot-studios failed, existing data preserved: ${error.message}`);
  process.exit(0); // fail-soft
}
