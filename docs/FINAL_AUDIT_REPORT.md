# Final Pre-Merge Audit — `masterclass-upgrade`

Branch: `masterclass-upgrade` (off `security-audit-fixes` @ `d7d4952`).
Nothing in this branch has been merged to `main` or deployed. `main`,
`package-lock.json`, `.gitignore`, and `.github/workflows/` were untouched
by every batch (the one workflow file, `ci.yml`, was added by the owner).

## (a) Before vs. after, across all 5 batches

| Dimension | Before (main @ audit) | After Batch 5 |
|---|---|---|
| Indexable HTML | Franchise pages server-rendered, but homepage had no H1/hero/search in initial HTML (nuqs CSR bailout); cold-failure franchise page was an indexable HTTP 200 soft-404 | Homepage SSR block (H1, clarity line, data-computed counts, 6 real 44px links); cold failure throws → HTTP 500, `no-store`, non-indexable; compact order table, Catch-Up Bridge heading, and Order Debate Diff summaries all in initial HTML |
| ISR / caching | `/watch-order/[slug]` built ƒ Dynamic despite `revalidate` — ISR never engaged; degraded results cached 7–30 days with warnings never rendered | SSG for all 37 slugs (`generateStaticParams`, `dynamicParams=false`, `revalidate=3600`); degraded gate: AI-failed/partial/low-enrichment ⇒ 1h TTL, never the 30-day snapshot, degraded totals excluded from schema/FAQ/OG; warnings rendered |
| Bugs fixed | — | 20+ (see §b), incl. silent-never-save progress sync, account-switch overwrite race, `.ics` infinite loop + 1-episode exports, AniList 429 self-poisoning cooldown, Jikan 400-episode silent truncation |
| Curated franchises | 5 of 37 SEO slugs | 10 of 37 (+Monogatari, Steins;Gate, Gundam UC, Evangelion, Attack on Titan) |
| Filler coverage | Arc-map expansion read `ranges[0]` only; filler arcs could inherit "Essential"; One Piece/Conan maps flagged zero filler | All ranges expanded, tier from arc importance; arc maps feed `innerOrder` (OP/Conan/Shippuden bypass the Jikan cap); OP 83 skippable filler eps (G-8 recommended, verified through ep 1155), Conan 584 anime-original eps through 1225 — both exact-match AnimeFillerList sync-check |
| Tests | 0 (no test script; `next lint` stale for Next 16) | 58 unit tests (9+12+14+11+12 per batch), ESLint flat config, `typecheck` script |
| Lint warnings | No working lint gate | 0 errors; warnings 426 → 422 → 418 → 411 → 410 (legacy debt, zero new in touched files) |
| Bundle | Zero code-splitting; `html-to-image` in initial franchise JS; `unoptimized` images, lazy hero covers | ShareCard/TimeBudgetCard via `next/dynamic` (html-to-image in lazy ~21KB chunks, none in initial JS); debate spoiler data lazy-imported on copy click; hero/primary covers eager + `fetchPriority="high"`, thumbnails use medium variants |
| Share loops | Share URLs encoded no state; Reddit markdown silently truncated at 25 rows; OG images franchise-only; Discord embeds linked `/?q=` | `?s=` state URLs (path + progress, view-only + explicit apply), `?cu=` catch-up plans, Time-Saved Receipt card, OG cards on watch-order/filler-list/season indexes + details, Discord embeds link `/watch-order/[slug]`, Reddit markdown spoiler-safe with no silent cap, zero orphaned sitemap URLs |

## (b) Bugs fixed and features shipped, by commit

- `c7652cb` — Docs only: `docs/RESEARCH_DOSSIER.md`, `docs/UPGRADE_PLAN.md`.
- `06e7d2e` — **Batch 1.** Cold-failure throw (`src/lib/cold-failure.ts`);
  crawlable homepage block; unverified "10,000+ titles" badge removed;
  Fate direct-answer block, human-curated vs auto-generated label, degraded
  warnings rendered, compact table + hide-titles; Reddit markdown rebuilt
  (`src/lib/share/reddit-markdown.ts`, `[Show] >!note!<`, honest clipboard
  errors); AniList 429 global cooldown removed (per-request backoff honoring
  Retry-After); `/api/og` param validation + SHA-256 cache key; robots.txt
  AI search/training bots grouped + commented separately (both allowed, per
  owner decision); sitemap priority/changefreq removed, lastmod only from
  real arc-map timestamps; ESLint flat config + typecheck + 9 tests.
- `5f7d977` — Owner added `.github/workflows/ci.yml` (GitHub App lacks
  workflows permission; CI unblocked).
- `a746ad0` — **Batch 2.** ISR root-cause fix (no `generateStaticParams` +
  uncached POST fetches); build-phase curated/shell fallback, runtime cold
  failure still throws; degraded cache gate (`src/lib/cache-gate.ts`);
  relation graph bounded BFS (concurrency 5, 8s timeouts),
  SUMMARY/COMPILATION/CONTAINS flagged recap-compilation, MUSIC as SPECIAL,
  root title validation on popularity fallback; curated 5→10 franchises;
  methodology page updated. Note: AoT OVA AniList ID unverified — MAL 18397
  kept, `anilistId` omitted (test asserts it is never hardcoded as AniList).
- `f87b7d0` + `7c11fa5` — **Batch 3.** Supabase sync: `.update().eq("id")`
  → `.upsert({user_id, progress_data, updated_at}, {onConflict:"user_id"})`
  (owner-verified: trigger creates no rows — `auth_users=2`,
  `progress_rows=0` — so sync previously never saved; UNIQUE + RLS already
  present, no migration). Errors surfaced; 900ms debounce captures user_id
  and cancels on account switch/sign-out; stale-tab `updated_at` guard;
  recency merge (no un-watch resurrection); NaN hydrate guard;
  `updateProgress` preserves rating/notes (`src/lib/progress-sync.ts`).
  `.ics`: impossible-schedule validation + iteration cap, 75-octet UTF-8
  folding, unique UIDs, and the caller bug that exported every entry as
  1 episode (`episodeCount`/`durationMinutes` property mismatch).
  Arc-map all-ranges expansion + filler tiering; arc maps → `innerOrder`;
  Jikan truncation flagged/labeled partial; enrichment limit disclosed;
  4-category taxonomy explained (not yet in data). `html-to-image` lazy
  chunks; hero image priority; medium thumbnails. Dead `ChronoCache`
  deleted (`7c11fa5`, separate commit due to push tooling).
- `f141f1b` — **Batch 4.** Shareable `?s=` state URLs
  (`src/lib/share/share-state.ts`, validated decode, view-only banner +
  explicit apply); Time-Saved Receipt (real canon vs skipped filler hours,
  unverifiable "100% Canon Path" claim removed); OG cards everywhere;
  Discord SEO slug links + `patchOriginal` checked +
  `scripts/register-discord-commands.mjs`; internal-link clusters +
  `SiteFooter` (zero orphaned sitemap URLs, test-asserted); copy sweep
  (about rewritten, slop removed, clarity line consistent); 44px targets;
  One Piece arc map rebuilt (57 segments, 83 skippable filler eps, G-8
  recommended, Elbaph tail unverified, verified through 1155); Conan
  `fillerRanges` (584 eps through 1225); both exact-match AnimeFillerList.
- Batch 5 (this commit) — **Catch-Up Bridge** (`src/lib/catch-up.ts`,
  `src/components/CatchUpBridge.tsx`): drop-off entry/episode picker,
  skip-filler toggle, minimum-canon path (entries, canon eps, filler
  skipped, hours), pace → finish date, `.ics` export of the remaining
  plan, Reddit Markdown copy, validated `?cu=` share param.
  **Order Debate Diff** (`src/lib/seo/order-debates.ts`,
  `src/components/OrderDebateDiff.tsx`): Fate (UBW-first vs Zero-first vs
  Deen 2006), Monogatari (novel vs broadcast), Gundam UC (0079 TV vs movie
  trilogy + Origin placement), Steins;Gate (release vs 23β split) —
  summary, camps, divergence points, preserves/trades-away, who-should-pick
  server-rendered in initial HTML; camp toggle; Reddit copy with
  `[Show] >!spoiler!<` wrapping. Spoiler-adjacent notes are stripped
  server-side and lazy-imported only on copy click, so they never appear
  in initial HTML or the RSC payload (curl-verified, §c). Mobile 360px
  audit (§c). This report.

## (c) Verification outputs (Batch 5, exact)

```
lint:      exit 0 — ✖ 410 problems (0 errors, 410 warnings)  [Batch 4: 411]
typecheck: exit 0 — tsc --noEmit clean
test:      ℹ tests 58 · pass 58 · fail 0  (46 prior + 12 Batch 5)
build:     exit 0 — ● /watch-order/[slug] SSG 1h +34 paths,
           ● /filler-list/[slug] 1d +10 paths, seasons SSG
```

Raw no-JS `curl` against the production build (AniList blocked from the
build machine, so curated fallbacks render — expected):

```
/watch-order/fate-series        HTTP 200  205,571B
  "Order Debate Diff" ✓  "Where the camps split" ✓  "Catch-Up Bridge" ✓
  "UBW-first (this guide's default)" ✓  "Zero-first (chronological)" ✓
/watch-order/monogatari-series  HTTP 200  165,758B
  "Order Debate Diff" ✓  "Catch-Up Bridge" ✓
  "Novel order (this guide's default)" ✓  "Broadcast / release order" ✓
/watch-order/gundam-uc          HTTP 200  162,419B  debate + bridge ✓
/watch-order/steins-gate        HTTP 200  138,593B  debate + bridge ✓
Spoiler-note occurrences in raw HTML: 0 (fate), 0 (monogatari)
```

Mobile 360×640 audit — verified from CSS/classes (computed, **not**
device-measured):

- Homepage: header ≈68px + section padding 24px + H1/clarity ≈96px +
  popular-guides chips 44px + gap 32px ⇒ search begins ≈276px from top,
  well inside the 640px viewport. Chips are 44px, horizontally scrollable
  by design (`overflow-x-auto`), no page-level horizontal overflow.
- Franchise page: sticky bar 68px (44px links), H1 + description +
  direct-answer block above the fold.
- New Batch 5 controls: every button/select/input `min-h-[44px]`, text
  `text-sm` or larger, `flex-wrap` button rows, `min-w-0` + `break-words`
  on grid cards and plan rows, single-column below `sm`. No fixed widths
  wider than the viewport; no 10–11px interactive labels.
- Still needs a real-device check: actual 360×640 rendering (font
  metrics, select dropdown behavior, sticky-bar overlap while scrolling,
  tap accuracy on the camp toggle), and FlowchartV2 internals, which were
  out of scope for this audit.

## (d) Owner checklist — before and after merging `masterclass-upgrade` → `main`

**Before merge:**

1. Capture Google Search Console + Bing Webmaster baselines (indexed
   pages, impressions, top queries) **before** merging — this is the only
   way to attribute post-merge movement. Still outstanding.
2. Confirm Vercel env vars for production (Supabase, Upstash, AI keys,
   `NEXT_PUBLIC_SITE_URL=https://aniwatchorder.cc`) and that the
   security-audit headers/CSP behave on a preview deployment.
3. Note the merge brings security hardening (`security-audit-fixes`) and
   all five batches to `main` together — they were never on `main`/live.
   Review the full diff once as a single PR.

**After merge / deploy:**

4. Watch the first production build duration with cold Redis: 37 franchise
   guides prerender at build; confirm build time and that ISR revalidation
   (1h) behaves on Vercel (untested locally).
5. Check CDN/WAF responses for AI search bots — `curl -A` with
   `OAI-SearchBot`, `Claude-SearchBot`, `PerplexityBot` user agents against
   a franchise page; confirm 200 + full HTML, not a challenge page.
   robots.txt allows both search and training bots (grouped separately,
   easy to flip).
6. Run `scripts/register-discord-commands.mjs` (env token; `--dry-run`
   first) so slash commands match the updated embeds.
7. Resubmit `sitemap.xml` in Search Console + Bing.
8. Test OG previews: paste a franchise, filler-list, and season URL into
   Discord, X, and Reddit drafts; confirm cards render with real counts.
9. Supabase sync smoke test: create a fresh account, mark progress,
   confirm a `user_progress` row is created (upsert), sign out/in and
   confirm progress returns; switch accounts and confirm no cross-write.
10. Spot-check live: homepage H1 in view-source, `/watch-order/fate-series`
    debate section, a `?s=` shared link (view-only banner), a `?cu=`
    catch-up link, `.ics` download.
11. Rollback: if production misbehaves, revert the merge commit on `main`
    (single PR = single revert) and redeploy; no DB migration was made, so
    rollback needs no data changes. Progress rows created by the new
    upsert are harmless to the old code.

## (e) Community / Reddit sharing checklist

- r/anime requires 10 in-sub comment karma before posting. Earn it by
  answering watch-order questions helpfully first — comment-first,
  Daily-thread participation, no link-dropping.
- One tool-announcement post is the allowance; make it count and disclose
  ownership plainly ("I built this"). No repeated self-promo, no selling,
  no link shorteners — full URLs only.
- Spoiler format: `[Show Ep. X] >!spoiler text!<`. The site's Reddit
  Markdown exports already produce this; don't strip the wrappers.
- AI-generated content is prohibited on r/anime — write posts and comments
  yourself, in your own words. Use the exports as data tables inside a
  human-written answer, not as the whole comment.
- Answer the question in the comment itself; the link is one attribution
  line at the end. If a thread only needs the order, paste the table and
  skip the pitch.
- Zero spam: no cross-posting the same announcement to multiple subs, no
  DM outreach, no sockpuppets. If a mod removes a post, accept it and ask
  via modmail before reposting anything.

## Honest remaining gaps

- Curated coverage 10/37 SEO franchises; the other 27 are auto-generated
  (labeled as such on-page).
- Dragon Ball / DBGT / Gintama arc maps still flag zero filler
  (sync-check warns); OP/Conan standard not yet applied there.
- 4-category filler taxonomy (Manga Canon / Mixed / Anime Canon / Filler)
  is explained on filler pages but not stored in the data.
- 410 legacy lint warnings remain (0 errors; burn-down only in touched
  files, per scope).
- 360px layout is CSS-computed, not device-measured.
- AoT OVA AniList ID unverified (MAL 18397 kept, AniList ID omitted);
  some other AniList IDs provisional pending API verification.
- Cold-Redis production build cost and Vercel ISR behavior unmeasured
  locally; Search Console/Bing baseline is an owner task (§d.1).
- Shared `?s=`/`?cu=` snapshots are point-in-time; they don't live-sync
  across devices (by design).

## Addendum (2026-12-18): PR #16 preview build failure — root cause + fix

The first Vercel preview build of this branch (`ca7763d`) failed, and the
CI `verify (push)` check timed out, while `verify (pull_request)` passed.
Root cause, from the build log: prerendering 37 `/watch-order/[slug]`
pages ran the full AniList relation-graph BFS + AI provider chain per slug
with no per-page deadline. AniList rate-limited the build IP (429s with
Retry-After waits up to 15s, 3 retries, compounding across the BFS), and
three of four AI providers were dead in the environment (Groq: invalid API
key; OpenRouter: retired `stealth/ox-alpha` model; GitHub Models: DNS
ENOTFOUND for `models.inference.ai.azure.com`), so each page burned ~16s
exhausting the provider chain before the deterministic fallback. The
degraded cache gate worked as designed (1h TTL, snapshot untouched), but
`/watch-order/dragon-ball` exceeded Next's 60s static-generation budget on
all 3 attempts and failed the build.

Fix (build-phase budgets, `src/lib/build-phase.ts`):

- **AI skipped during prerender** — deterministic/curated order, marked
  degraded (1h TTL, no snapshot), so ISR revalidation enriches with AI at
  runtime within the hour.
- **25s per-page build deadline** racing generation; on timeout the page
  renders curated ground truth or the direct-answer shell. Runtime cold
  failure still throws (Batch 1 behavior unchanged).
- **Build-phase AniList retry cap** — max 1 retry, wait capped at 2s
  (runtime still honors Retry-After up to 15s).
- **Consecutive-deadline circuit** — after 3 straight build timeouts,
  remaining pages skip generation immediately instead of each paying the
  deadline sequentially.
- **Runtime AI circuit breaker** (`src/lib/ai-circuit.ts`) — a provider
  failing with a permanent auth/config/model/DNS error is disabled for the
  process lifetime; total chain budget capped at 20s. Transient timeouts
  never disable a provider.
- `staticPageGenerationTimeout: 120` as safety margin only; the deadline
  is the primary bound.

Owner env actions (code degrades gracefully regardless, but AI enrichment
needs at least one healthy provider): rotate or remove `GROQ_API_KEY`
(current value rejected as invalid); replace the OpenRouter model
(`stealth/ox-alpha` is retired — pick a current model slug); check the
GitHub Models endpoint/token (`models.inference.ai.azure.com` did not
resolve from the build region). Google Gemini was the only provider that
responded during the preview build.
