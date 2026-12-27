<div align="center">

# MyAniWatchOrder

### Zero first or UBW first? We settle it.

**Watch orders, filler lists, anime news, and charts — made by a fan who got tired of guessing.**

[![Live Site](https://img.shields.io/badge/LIVE-aniwatchorder.cc-f5a623?style=for-the-badge)](https://aniwatchorder.cc)
[![License: MITNC-1.1](https://img.shields.io/badge/License-MITNC--1.1-red?style=for-the-badge)](LICENSE)
[![X](https://img.shields.io/badge/X-@WatchOrderHQ-black?style=for-the-badge&logo=x)](https://x.com/WatchOrderHQ)
[![Bluesky](https://img.shields.io/badge/Bluesky-@watchorderhq-blue?style=for-the-badge&logo=bluesky)](https://bsky.app/profile/watchorderhq.bsky.social)
[![Telegram](https://img.shields.io/badge/Telegram-@WatchOrderHQ-26A5E4?style=for-the-badge&logo=telegram)](https://t.me/WatchOrderHQ)
[![Discord](https://img.shields.io/badge/Discord-Join-5865F2?style=for-the-badge&logo=discord)](https://discord.gg/xXQYPUNum)

**[aniwatchorder.cc](https://aniwatchorder.cc)** · Watch-order guides & filler lists only — no video streams.

</div>

---

## The problem every fan knows

> *"I want to watch Fate. There are seasons, routes, movies, OVAs, and every thread online disagrees."*

> *"One Piece has over a thousand episodes. Which ones can I actually skip?"*

> *"A sequel drops next month. Can I catch up in time, or am I cooked?"*

MyAniWatchOrder answers those questions with numbers, verdicts, and receipts — not vibes, not spoilers, not a spreadsheet dumped on your head.

## What you get

### 🗺️ Watch orders that take a side

- **37 franchise guides** — Fate, Monogatari, Steins;Gate, Gundam UC, Evangelion, Attack on Titan, JoJo, One Piece, and more.
- **Order Debate Diff** — where fans fight about order (Zero-first vs UBW-first), both camps get shown side by side: what each route protects, what each route spoils, and our verdict. Fight us.
- **Catch-Up Bridge** — sequel announced? See exactly what stands between you and ready.
- Per-entry covers, episode counts, runtimes, and finish-date math at your pace. Export your plan to your calendar.

### 🗑️ Filler lists with no mercy

- **13 filler lists** with exact episode ranges: skip, watch, or "this filler actually slaps."
- **Filler Hall of Shame** — Detective Conan sits at **47.7% filler** (584 of 1,225 episodes, verified). Bleach, Naruto, and Shippuden are not far behind. One Piece? 94 total filler, 83 skippable — and G-8 stays, because G-8 earned it.
- Arc-level shame blocks, a worth-watching filler tier, and hours-saved math for every franchise.

### 📰 News, biggest first

- Anime news from **Anime News Network, Crunchyroll, Anime Corner, and MyAnimeList**, deduplicated across sources — one story, one card, "+N more reports" when everyone covers it.
- Ranked by what fans actually care about: season announcements and renewals up top, illustration posts and licensing filler buried where they belong. Prefer pure chronological? One toggle.
- Every card carries its source badge, a fan take, and a watch-order link when the franchise has a guide. News should tell you what to watch next, not just what happened.

### 📊 Charts worth arguing about

- **Year charts** — top rated, most popular, non-sequel, most favourited, trending, hidden gems. Covers, score bars, podium for the top three.
- **Archive 2010–2025** — best-of charts for sixteen years of anime. Settle "2015 vs 2023" with data.
- **Character popularity** and **Studio Wars** — fan favourites and studio track records, snapshotted from AniList.
- **Time-cost rankings** — the shortest honest path to "caught up," filler-skipped, with weekend-binge verdicts.
- **Biggest Risers** — daily snapshots track what's climbing. AniList has no history API, so we built our own memory.

### 🎲 Discover something tonight

- **Mood lanes** — cry properly, hype, brain on, cozy, weird worlds. Pick a feeling, get covers, not a lecture.
- **Start Cold** — non-sequel picks you can start tonight with zero homework, filterable by genre.
- **Vibe search** — describe the show you want in plain words; get matched against real AniList tags, with reasons you can read.

### ⏱️ Catch-up calculator

The question nobody else computes: **can you finish before the sequel drops?**

Episodes left, filler you can skip, hours required, hours per day until premiere — and a verdict: easy, grind, brutal, or impossible. Plan like a fan with a deadline, because you are one.

### 📌 Your list, synced

Watchlist with statuses, remaining episodes and hours per show, guest mode with no account, and sync when you sign in. Progress tracking that survives your phone, your laptop, and your bad decisions.

## Honesty rules

This site runs on trust, so the rules are printed where everyone can see them:

- **Verified vs fan-mapped, labelled.** Conan and One Piece filler counts are verified against source data. Curated maps say "fan-mapped, not source-checked" until they are. Zero-filler claims we haven't verified are flagged, never crowned.
- **No fabricated numbers.** No fake stats, no invented testimonials, no padded rankings. If a tier has exactly one arc in it, the tier shows one arc.
- **Snapshot dates stamped.** Charts say when the data was captured. Trending means "trending at last snapshot," and it says so.
- **Sources credited.** News links back to its source. Cover art and scores come via [AniList](https://anilist.co) — go give them love, they power half of anime fandom's tooling.
- **Spoiler-safe by default.** Order guides protect reveals. Spoiler notes stay hidden until you ask.

## How it runs itself

No paid APIs. No manual posting grind. The whole engine runs on free tiers and scheduled jobs:

| Job | Cadence | What it does |
|---|---|---|
| News fetch + publish | 3× daily | Pulls RSS, dedupes, ranks, posts to Bluesky / Discord / Telegram, prepares the X post pack |
| AniList snapshot | Daily | Captures current + next year charts and airing times; feeds Risers and countdowns |
| Character / studio snapshot | Monthly | Refreshes popularity and Studio Wars data |
| Archive snapshot | Once | Best-of 2010–2025, static forever after |

Channels: [X @WatchOrderHQ](https://x.com/WatchOrderHQ) · [Bluesky](https://bsky.app/profile/watchorderhq.bsky.social) · [Telegram](https://t.me/WatchOrderHQ) · [Discord](https://discord.gg/xXQYPUNum). Media-first posts, fan voice, debate question at the end. That's the house style.

AI assistance, where used, runs through a free-tier failover chain (Cerebras → Groq → Gemini → Mistral → Cloudflare → OpenRouter) with circuit breakers — and it never invents shows, episodes, or numbers. Data comes from AniList and source feeds; wording is the only thing a model touches.

## Tech stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router) · React 19 · TypeScript |
| Styling | Tailwind CSS v4 |
| Data | AniList GraphQL · RSS (ANN / Crunchyroll / Anime Corner / MAL) · committed JSON snapshots |
| State / cache | Zustand · TanStack Query · Upstash Redis |
| Auth / sync | Supabase (optional — the site works fully as a guest) |
| Automation | GitHub Actions crons ($0) |
| Hosting | Vercel |

Security is not an afterthought: strict CSP, security headers, rate limits, and signature-verified Discord interactions ship in production.

## Quick start

```bash
git clone https://github.com/agenticweeb/myaniwatchorder.git
cd myaniwatchorder
npm install
npm run dev
# → http://localhost:3000
```

Most pages render from committed snapshot data, so the site works locally with no keys. Optional environment variables unlock AI wording, Redis caching, Supabase sync, and the Discord bot:

```env
# AI wording (any one provider; failover handles the rest)
CEREBRAS_API_KEY=
GROQ_API_KEY=
GOOGLE_AI_API_KEY=

# Cache
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=

# Auth + sync (optional)
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=

NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

Verify your checkout:

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

## Contributing

Fan corrections are the best contributions this project can get:

- **Filler data wrong?** Open an issue with the franchise, episode range, and your source. Verified corrections get the label upgraded.
- **Watch order debate?** Bring receipts — what each route spoils or protects. Strong arguments change verdicts.
- **New franchise guide?** Check existing guides for the format: entries, tiers, debate diff where fans actually fight.
- Keep copy in fan voice. If it sounds like a SaaS landing page, rewrite it.

## License

**MITNC-1.1** (MIT + No Capture) — see [LICENSE](LICENSE).

Use it, fork it, build on it, ship it. Keep the attribution, keep the license notice, and don't capture the project into a closed, proprietary service that strips the freedom it was shared with. Source-available, not OSI Open Source — the distinction is deliberate and explained in the license itself.

---

<div align="center">

**Built by a fan, for fans who refuse to watch filler by accident.**

[aniwatchorder.cc](https://aniwatchorder.cc) · [@WatchOrderHQ](https://x.com/WatchOrderHQ)

<sub>G-8 stays. Bount goes. Fight us.</sub>

</div>
