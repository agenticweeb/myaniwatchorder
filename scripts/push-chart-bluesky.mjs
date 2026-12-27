// Post chart/news to Bluesky via app password. $0, runs in GitHub Actions.
// Env: BLUESKY_HANDLE, BLUESKY_APP_PASSWORD. Flags: --dry-run, --test,
// --text "..." --image-url URL --alt "..."
const args = process.argv.slice(2);
const dry = args.includes("--dry-run");
const get = (k, d = "") => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };

const year = Number(get("--year", String(new Date().getUTCFullYear())));
const text = args.includes("--test")
  ? `Best Anime of ${year} so far, AniList scores, popularity floor applied. Full chart + watch orders: https://aniwatchorder.cc/charts/${year}\n\nWhich ranking starts a fight? 👇`
  : get("--text");
const imageUrl = get("--image-url", `https://aniwatchorder.cc/api/chart-card?year=${year}&view=top-rated`);
const alt = get("--alt", `Best Anime of ${year} chart card from aniwatchorder.cc`);
if (!text) { console.error("Missing --text or --test"); process.exit(1); }
if ([...text].length > 300) { console.error(`Text too long: ${[...text].length}/300`); process.exit(1); }

// Byte-offset facets for URLs (Bluesky requires UTF-8 byte ranges)
const enc = new TextEncoder();
const facets = [];
for (const m of text.matchAll(/https?:\/\/[^\s]+/g)) {
  const start = enc.encode(text.slice(0, m.index)).length;
  facets.push({ index: { byteStart: start, byteEnd: start + enc.encode(m[0]).length },
    features: [{ $type: "app.bsky.richtext.facet#link", uri: m[0] }] });
}

if (dry) { console.log(JSON.stringify({ text, facets, imageUrl, alt }, null, 1)); process.exit(0); }

const { BLUESKY_HANDLE, BLUESKY_APP_PASSWORD } = process.env;
if (!BLUESKY_HANDLE || !BLUESKY_APP_PASSWORD) { console.error("Missing BLUESKY_HANDLE/BLUESKY_APP_PASSWORD env"); process.exit(1); }
const api = "https://bsky.social/xrpc";
const session = await (await fetch(`${api}/com.atproto.server.createSession`, {
  method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ identifier: BLUESKY_HANDLE, password: BLUESKY_APP_PASSWORD }),
})).json();
if (!session.accessJwt) { console.error("Login failed:", JSON.stringify(session)); process.exit(1); }
const auth = { Authorization: `Bearer ${session.accessJwt}` };

let embed;
if (imageUrl) {
  const img = await fetch(imageUrl);
  if (!img.ok) { console.error(`Image fetch HTTP ${img.status}`); process.exit(1); }
  const bytes = Buffer.from(await img.arrayBuffer());
  if (bytes.length > 2_000_000) { console.error(`Image ${bytes.length}B exceeds 2MB`); process.exit(1); }
  const up = await (await fetch(`${api}/com.atproto.repo.uploadBlob`, {
    method: "POST", headers: { ...auth, "Content-Type": "image/png" }, body: bytes,
  })).json();
  if (!up.blob) { console.error("Upload failed:", JSON.stringify(up)); process.exit(1); }
  embed = { $type: "app.bsky.embed.images", images: [{ image: up.blob, alt, aspectRatio: { width: 1600, height: 900 } }] };
}

const rec = await (await fetch(`${api}/com.atproto.repo.createRecord`, {
  method: "POST", headers: { ...auth, "Content-Type": "application/json" },
  body: JSON.stringify({ repo: session.did, collection: "app.bsky.feed.post",
    record: { $type: "app.bsky.feed.post", text, facets, embed, createdAt: new Date().toISOString() } }),
})).json();
if (!rec.uri) { console.error("Post failed:", JSON.stringify(rec)); process.exit(1); }
console.log("Posted:", rec.uri);
