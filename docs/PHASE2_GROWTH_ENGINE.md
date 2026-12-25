# Phase 2 Growth Engine — $0 APIs, Human in the Loop

Status: plan only. Ship nothing from this doc without owner GO per gold slice.
Base: `main` @ `7de7fa7` (PR #16 merged 2026-12-18; PR #18/#20 merged after).

Rules: spend $0 on APIs. Run no browser bots. Post to X by hand.
Offload polling and snapshots to GitHub Actions. Host site and cards on Vercel.
Use Muse to think, draft, render, and audit. Burn zero idle Muse tokens.

## 1. Data + Card Engine

Build one service: `getYearChart(year)`. Return ranked JSON once.
Feed three outputs from that JSON: site page, Discord embed, PNG card.
Never fork numbers across channels.

Query AniList GraphQL (reuse `src/lib/anilist-client.ts` backoff,
extend `src/lib/discover/shelf-service.ts` browse query):

- Window: `startDate_greater: YYYY0101`, `startDate_lesser: YYYY1231`,
  `type: ANIME`, `isAdult: false`, paginate `perPage: 50`.
- Top Rated: `sort: SCORE_DESC` + popularity floor (kill 92% / 200-voter noise).
- Most Popular: `sort: POPULARITY_DESC`.
- Fields: `id, title, format, episodes, status, averageScore, meanScore,
  popularity, favourites, trending, genres, season, seasonYear,
  coverImage { large color }, studios(isMain) { nodes { name } }, source,
  rankings { rank type season year },
  relations { edges { relationType node { id format seasonYear } } }`.
- Non-Sequel Standouts: keep titles with no `PREQUEL` edge.
  Drop `RECAP` / `SPECIAL` formats. Rank by score, floor by popularity.
- Biggest Risers: AniList serves no history. Snapshot daily, diff 7/30 days.
  Store `{id, averageScore, popularity, favourites, date}` for top ~200.
  Start snapshotting before launch. Nobody can backfill this data.

Snapshot job: GitHub Actions cron, daily, $0.
Fetch AniList, append JSON snapshot, commit to repo data branch or artifact.
Keep Muse VM out of the loop. Keep Vercel crons for site refresh only.

Site: add `/charts/2026` ISR page. Render four ranked tables server-side.
Link each title to its watch-order guide where one exists.
Ship JSON-LD ItemList. Keep CSP and headers untouched.

Cards: extend `/api/og` pattern (`next/og` ImageResponse, Redis cache).
Render 1600×900 PNG: rank, cover, title, score, popularity, delta arrow.
Design flat ink-black + amber accent. Ban purple-blue gradients.
Stamp source + date on every card: "AniList data, YYYY-MM-DD".

## 2. Auto-Post Channels ($0 only)

- Discord: reuse webhook + bot already in repo
  (`src/app/api/cron/spotlight/route.ts`, `src/app/api/discord/interactions/route.ts`,
  `scripts/register-discord-commands.mjs`). Push chart embed + card PNG.
  Owner still owes: run register script once.
- Bluesky (optional): free app password, plain HTTPS `createRecord` + blob upload.
  Mirror Discord posts. Kill switch: delete app password.
- X: zero API, zero bots. Human posts from post-pack (section 3).
- Facebook/Threads: human posts from same pack, only if owner wants reach there.

## 3. Telegram Relay Handoff ($0)

Relay: `agenticweeb/muse-telegram-relay`. Host `app.py` on free Python host
or paste `cloudflare-worker-alt.js` into Cloudflare Workers.
Secrets live on relay host only: bot token, chat ID, relay secret.
Muse sends Bearer secret via secure entry. Never paste secrets in chat.

Gap to fix before wiring: relay sends files via Telegram `sendDocument`
(uncompressed, good for PNG) but ships no `sendPhoto` route and no
multi-message pack route. Caption caps at 1024 chars. Send pack as
separate messages in fixed order; owner copy-pastes each block.

Post-pack format (one pack per post, target under 60 seconds to publish):

```text
MSG 1  /send-file   chart-2026-top10.png  (document, uncompressed)
       caption: "POST PACK — X — <date> — save image, copy MSG 2"
MSG 2  /notify      MAIN POST (exact text, zero URLs, debate hook last line)
MSG 3  /notify      SELF-REPLY (link + one-line context)
MSG 4  /notify      REPLY BAIT x3 (short answers to likely comments)
MSG 5  /notify      ALT TEXT + hashtags note + best posting window
```

Owner flow: save PNG → paste MSG 2 → attach PNG → post →
reply with MSG 3 → pin reply bait for first hour. Done in under 60 seconds.

Inbound commands: skip `/queue` polling for Phase 2.
Polling burns cycles and adds latency. Owner steers Muse in chat instead.
Keep `/ping/<slug>` hook off until owner orders it.

## 4. X Rules Baked Into Every Pack

Source: `xai-org/x-algorithm` (`vm-ranker/params.rs`, `README.md`).
Weights scale predicted probability, not raw counts.

- Earn replies/quotes/copy-link shares (5.0 / 7.0 / 20.0), not likes (0.708).
  End main post with a real debate question.
- Hold dwell: dense legible card, thread pays off every post.
- Stay fresh: 48h age filter, author-diversity decay, content dedup.
  Space posts. Vary format. Never repost same card.
- Build mutuals: out-of-network discount ×0.75, mutual originals +15 reply boost.
  Reply in anime community daily. Post originals only.
- Dodge negative signals: not-interested −61.8, mute −58.8, report −234.
  Zero bait, zero link spam. Link lives in self-reply (open-link weight 0.2).

## 5. Gold Slice (First Ship)

Ship smallest vertical slice. Verify. Stop. Report proof. Wait for GO.

1. GitHub Actions daily snapshot job writes first AniList snapshot file.
2. `getYearChart(2026)` returns four ranked lists from live AniList + snapshot.
3. Render 1 PNG card (Top 10) via card renderer. Owner eyeballs it.
4. Push card + embed to Discord via existing webhook.
5. Send 1 test post-pack through `muse-telegram-relay` to owner phone.
6. Owner posts to X by hand, clocks the flow, reports friction.

Pass bar: snapshot file committed, chart numbers match AniList spot-check,
PNG renders crisp at 1600×900, Discord embed lands, pack arrives in order,
owner publishes in under 60 seconds. Label anything else Not Verified.

## Locked Until Owner GO

App code, workflows, account creation, key setup, posting, relay wiring.
Each slice ships on its own branch. Owner merges. Nobody merges to `main` blind.
